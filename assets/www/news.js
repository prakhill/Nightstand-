// Finance News briefing: Top 5 India + Top 5 Global free finance news, refreshed every morning at 6:00 AM.
// Commodity tabs (Gold, Silver, Crude Oil, Natural Gas, Copper): one Top 5 each. Refresh fetches the latest; editions and read marks sync between devices.
// Includes 3-minute Morning Audio Briefing, News <-> Finance Course auto-links, and synced Personal Watchlist & Impact Radar.
// Loaded lazily from the Library header. Uses a shadow root for chrome and a light-DOM slot for article text so Android text selection works natively.
import { Readability } from './readability.js';
import * as More from './more.js';
import { S } from './store.js';
import * as Quiet from './quiet.js';
import * as Lock from './lock.js';
import { upcomingEvents, formatEventDate } from './events.js';

const CACHE_KEY = 'ns-news-v1';
const LOG_KEY = 'ns-news-log';
const MOVED_KEY = 'ns-news-log-moved';
const TWO = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${TWO(d.getMonth() + 1)}-${TWO(d.getDate())}`;
export const editionDay = (now = Date.now()) => iso(new Date(now - 6 * 36e5)); // rolls over sharply at 6:00 AM local time

const FEEDS = {
  india: [
    { name: 'Mint', u: 'https://www.livemint.com/rss/markets' },
    { name: 'Economic Times', u: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms' },
    { name: 'Business Standard', u: 'https://www.business-standard.com/rss/finance-103.rss' },
    { name: 'Mint Economy', u: 'https://www.livemint.com/rss/economy' },
    { name: 'ET Economy', u: 'https://economictimes.indiatimes.com/news/economy/rssfeeds/1373380680.cms' },
    { name: 'RBI', u: 'https://www.rbi.org.in/pressreleases_rss.xml' },
  ],
  global: [
    { name: 'CNBC Finance', u: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664' },
    { name: 'CNBC World', u: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362' },
    { name: 'BBC Business', u: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
    { name: 'The Guardian', u: 'https://www.theguardian.com/uk/business/rss' },
  ],
};

// Commodity tabs: publishers' own free feeds (their links open the full article). `re` says what a story must be about.
const BL = (s) => `https://www.thehindubusinessline.com/markets/${s}/feeder/default.rss`, MINING = (s) => ({ name: 'Mining.com', u: `https://www.mining.com/commodity/${s}/feed/` });
const ET = { name: 'Economic Times', u: 'https://economictimes.indiatimes.com/markets/commodities/rssfeeds/1808152121.cms' };
const BLC = { name: 'BusinessLine', u: BL('commodities') }, BLG = { name: 'BusinessLine Gold', u: BL('gold') }, FXS = { name: 'FXStreet', u: 'https://www.fxstreet.com/rss/news' };
const OILP = { name: 'OilPrice', u: 'https://oilprice.com/rss/main' }, RIG = { name: 'Rigzone', u: 'https://www.rigzone.com/news/rss/rigzone_latest.aspx' };
const CNBCE = { name: 'CNBC Energy', u: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=19836768' };
export const COMMODITIES = {
  gold: { name: 'Gold', q: 'gold price', re: /\b(gold|bullion|sovereign gold bonds?)\b/i, feeds: [BLG, ET, MINING('gold'), FXS] },
  silver: { name: 'Silver', q: 'silver price', re: /\b(silver)\b/i, feeds: [MINING('silver'), BLG, ET, FXS] },
  crude: { name: 'Crude Oil', q: 'crude oil price', re: /\b(crude|brent|wti|opec\+?|oil (price|prices|market|supply|demand|output|futures)|oil (rises|falls|slips|gains|jumps|drops|extends|settles))\b/i, feeds: [OILP, ET, BLC, CNBCE, RIG] },
  natgas: { name: 'Natural Gas', q: 'natural gas price', re: /\b(natural gas|natgas|lng|henry hub|gas (price|prices|futures|storage|supply|demand))\b/i, feeds: [{ name: 'NGI', u: 'https://www.naturalgasintel.com/feed/' }, OILP, RIG, CNBCE, ET, BLC] },
  copper: { name: 'Copper', q: 'copper price', re: /\b(copper)\b/i, feeds: [MINING('copper'), ET, BLC, { name: 'Northern Miner', u: 'https://www.northernminer.com/feed/' }] },
};
const TABS = [['finance', 'Finance'], ...Object.entries(COMMODITIES).map(([k, c]) => [k, c.name])];
const gnews = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-IN&gl=IN&ceid=IN:en`; // only to fill up a thin day
const COMM_JUNK = /\b(rates? today|today['’]?s (gold|silver) (rate|price)|(gold|silver) rates? in india|according to fxstreet|price today in|rates? in (delhi|mumbai|chennai|kolkata|bengaluru|hyderabad|your city)|gold medals?|gold coast|silver screen|silver jubilee|silver medals?|stocks? to buy)\b/i;
const MARKET_WORDS = /\b(price|prices|futures|market|demand|supply|output|rally|rallies|falls?|rises?|gains?|slips?|jumps?|drops?|record|inventor(y|ies)|storage|exports?|imports?|mine|mining|forecast|outlook|fed|dollar|tariffs?|opec|mcx|etf)\b/gi;

// News <-> Finance Course auto-links: real-world news concepts mapped directly to exact Course lesson IDs
const CONCEPT_LINKS = [
  [/\b(repo rate|monetary policy|central bank|rbi|reserve bank|federal reserve|fed\b|ecb|boj|rate cut|rate hike|interest rate)\b/i, 'ma5', 'The central bank and its one big lever'],
  [/\b(inflation|cpi|wpi|consumer price|price rise)\b/i, 'ma3', 'Measuring inflation: the basket'],
  [/\b(gdp|gross domestic product|economic growth|recession|slowdown)\b/i, 'ma2', 'GDP: one number for a whole country'],
  [/\b(rupee|inr|usd|dollar|forex|exchange rate|currency)\b/i, 'ma8', 'The rupee against the dollar'],
  [/\b(tariff|tariffs|customs duty|trade war|quota|protectionis)\b/i, 'in7', 'Tariffs, quotas and who really pays'],
  [/\b(trade deficit|current account|fii|fpi|capital flow|foreign investor|export|import)\b/i, 'ma9', 'Trade and capital flows'],
  [/\b(g-sec|treasury|bond yield|sovereign bond|yields?\b|debenture)\b/i, 'fb4', 'A bond: price up, yield down'],
  [/\b(yield curve|inverted curve|short-term yield|long-term yield)\b/i, 'fb5', 'The yield curve: a price list for time'],
  [/\b(duration|convexity|bond sensitivity)\b/i, 'fc5', 'How much does a bond move? Duration'],
  [/\b(npa|bad loan|non-performing|provision|basel|capital adequacy)\b/i, 'bk3', 'Bad loans, own capital & Basel'],
  [/\b(nim\b|net interest margin|casa\b|credit growth|deposit growth|lender)\b/i, 'bk2', 'How a bank earns: NIM & CASA'],
  [/\b(bank run|alm\b|asset liability|liquidity crisis)\b/i, 'bk4', 'ALM, duration gap and bank runs'],
  [/\b(ipo|initial public|rights issue|listing gain|greenshoe)\b/i, 'cf16', 'Raising money: IPO & rights'],
  [/\b(f&o|options?\b|call option|put option|derivatives?|sebi.*option)\b/i, '5', 'What an option really is'],
  [/\b(vix|volatility|implied vol)\b/i, '13', 'What the VIX number is telling you'],
  [/\b(expiry day|weekly expiry|monthly expiry)\b/i, '21', 'Expiry day: when tickets expire'],
  [/\b(futures?\b|margin call|rollover)\b/i, '1', 'What a future really is'],
  [/\b(p\/e|price-to-earnings|roe\b|valuation|multiples?|earnings|net profit)\b/i, 'fb3', 'P/E, P/B, ROE and debt'],
  [/\b(cash flow|free cash|capex|operating cash|working capital)\b/i, 'ac16', 'The cash flow statement'],
  [/\b(dividend|buyback|share repurchase)\b/i, 'cf11', 'Do dividends matter?'],
  [/\b(merger|acquisition|takeover|buyout|m&a)\b/i, 'dl3', 'Mergers and synergies'],
  [/\b(fiscal deficit|union budget|sovereign debt|government borrowing)\b/i, 'ma7', 'The state’s purse: taxes, spending, debt'],
  [/\b(gst|ind as|accounting standard)\b/i, 'ac30', 'Principles, Ind AS and GST'],
  [/\b(etf|mutual fund|index fund|sip\b|nifty|sensex)\b/i, 'fb11', 'Funds, indices and the price of advice'],
  [/\b(crude|brent|opec|gold|bullion|commodity)\b/i, 'ma11', 'Fed, dollar, gold, oil, NIFTY'],
  [/\b(startup|funding round|venture capital|dilution|pre-money)\b/i, 'dl6', 'Startup valuation & dilution'],
  [/\b(credit rating|default|junk bond|cds\b)\b/i, 'iv10', 'FRA and credit default swaps'],
  [/\b(upi|bitcoin|crypto|cbdc|digital rupee)\b/i, 'bk7', 'UPI, bitcoin and central bank coins'],
  [/\b(esg|carbon credit|green bond)\b/i, 'bk8', 'ESG and carbon'],
];

export function matchLessons(text, max = 3) {
  const s = String(text || ''), out = [], seen = new Set();
  for (const [re, id, title] of CONCEPT_LINKS) {
    if (seen.has(id) || !re.test(s)) continue;
    seen.add(id); out.push({ id, title });
    if (out.length >= max) break;
  }
  return out;
}

const WATCH_PRESETS = ['RBI', 'SEBI', 'Nifty', 'HDFC Bank', 'Reliance', 'Gold', 'Fed', 'Rupee', 'Banking', 'Oil'];
export const watchList = () => More.live('watch').map(([k, v]) => ({ k, name: v.name || k })).sort((a, b) => a.name.localeCompare(b.name));
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function watchHits(story, list = watchList()) {
  if (!list.length) return [];
  const hay = `${story.title || ''} ${story.summary || ''}`;
  return list.filter((w) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escRe(w.name)}(?:$|[^\\p{L}\\p{N}])`, 'iu').test(hay));
}

const THEMES = {
  paper:  ['#eceae4', '#f7f5f0', '#e3dfd5', '#1d1c1a', '#5f5b55', '#cfccc3', '#157347', '#b91c1c', '#2b5876', '#fff'],
  white:  ['#ffffff', '#f4f4f4', '#eaeaea', '#141414', '#595959', '#dcdcdc', '#157347', '#b91c1c', '#2b5876', '#fff'],
  sepia:  ['#f1e4c8', '#f8efda', '#e7d5b0', '#46351f', '#6d583d', '#d8c59f', '#156b40', '#a82020', '#7a4a1c', '#fff'],
  night:  ['#1b1c1e', '#282a2d', '#32353a', '#c9c6bf', '#9b9790', '#3a3c40', '#34d399', '#f87171', '#8fb8d4', '#13202a'],
  black:  ['#000000', '#161616', '#222222', '#b3b0a9', '#918e88', '#2c2c2c', '#34d399', '#f87171', '#8fb8d4', '#13202a'],
  kindle: ['#dddcd6', '#e9e8e3', '#d0cfc7', '#1c1c1c', '#4a4a45', '#aeada6', '#1c1c1c', '#50504b', '#2a2a2a', '#fff'],
  ink:    ['#ffffff', '#ffffff', '#efefef', '#000000', '#333333', '#777777', '#000000', '#444444', '#000000', '#fff'],
};
const FONTS = {
  Literata: 'Literata, serif',
  Merriweather: 'Merriweather, serif',
  Lora: 'Lora, serif',
  Atkinson: '"Atkinson Hyperlegible", system-ui, sans-serif',
  System: 'system-ui, sans-serif',
};

const CSS = `
:host{position:fixed;inset:0;z-index:10;display:block;background:var(--bg);color:var(--ink);font:16px/1.5 var(--sans);overflow:hidden;
  --sans:"Atkinson Hyperlegible",system-ui,sans-serif;--serif:var(--ff,Literata,Georgia,serif);--sp:cubic-bezier(0.2,0,0,1)}
:host([hidden]){display:none!important}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
button,input{font:inherit;color:inherit}button{background:none;border:0;padding:0;cursor:pointer}
button:focus-visible,input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.shell{position:absolute;inset:0;display:flex;flex-direction:column;background:var(--bg);overflow:hidden}
.top{flex:none;display:flex;align-items:center;gap:4px;min-height:52px;padding:calc(6px + var(--st,0px)) calc(8px + var(--sr,0px)) 6px calc(8px + var(--sl,0px));
  background:var(--bg);border-bottom:1px solid var(--line);z-index:2}
.top b{flex:1;font:650 17px/1.2 var(--serif);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
.ic{width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:50%}
.ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ic:active{background:var(--soft)}
.ic.bulb.lit svg{fill:#ffd44d;stroke:#c98a00;filter:drop-shadow(0 0 5px #ffb900) drop-shadow(0 0 11px #ffc93c)}
.ic.bulb.busy svg{fill:#ffd44d66;stroke:#c98a00;animation:nwBulb 1s ease-in-out infinite alternate}
@keyframes nwBulb{from{filter:none;opacity:.45}to{filter:drop-shadow(0 0 7px #ffb900);opacity:1}}
.scroll{flex:1;overflow-y:auto;overflow-x:clip;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
  padding:16px calc(max(16px,var(--m,20px)) + var(--sr,0px)) calc(96px + var(--sb,0px)) calc(max(16px,var(--m,20px)) + var(--sl,0px))}
.in{width:100%;max-width:740px;margin:0 auto}
.enter{animation:nwIn .2s var(--sp) both}
@keyframes nwIn{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
:host([data-paper=ink]) *,:host([data-paper=ink]) *::before,:host([data-paper=ink]) *::after{animation:none!important;transition:none!important;box-shadow:none!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
.sel-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(22px + var(--sb,0px));z-index:20;background:var(--card);border:1px solid var(--line);border-radius:24px;box-shadow:0 4px 18px #0004;display:flex;align-items:center;padding:4px 8px;gap:2px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 20px)}
.sel-bar[hidden]{display:none!important}
.sel-bar button{min-height:42px;padding:0 14px;font:700 14.5px/1 var(--sans);border-radius:20px;color:var(--ink)}
.sel-bar button:active{background:var(--soft)}
`;

const BODY_CSS = `
:where(.nw),:where(.nw) *{box-sizing:border-box;min-width:0}
:where(.nw) button,:where(.nw) input{font:inherit;color:inherit}:where(.nw) button{background:none;border:0;padding:0;cursor:pointer}
.nw{font:16px/1.55 var(--sans);color:var(--ink);overflow-wrap:break-word}
.nw-sub{font-size:13.5px;color:var(--mute);margin:0 0 12px;line-height:1.45}
.nw-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 16px}
.nw-audio{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 18px}
.nw-audio-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.nw-audio-line{font-size:14px;line-height:1.45;color:var(--ink);margin:10px 0 0;padding-top:10px;border-top:1px solid var(--line)}
.nw-watch{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 18px}
.nw-wtag{display:inline-flex;align-items:center;gap:4px;min-height:34px;padding:0 11px;border-radius:17px;background:var(--card);border:1px solid var(--line);font:600 13px/1 var(--sans);color:var(--ink)}
.nw-wtag.hit{border-color:var(--acc);color:var(--acc)}
.nw-wbadge{font:700 11.5px/1 var(--sans);padding:3px 7px;border-radius:8px;background:color-mix(in srgb,var(--acc) 15%,transparent);color:var(--acc)}
.nw-events{margin:0 0 18px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
.nw-events summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;min-height:44px;padding:10px 14px;font:600 14px/1.3 var(--sans)}
.nw-events summary::-webkit-details-marker{display:none}
.nw-events summary:focus-visible{outline:2px solid var(--acc);outline-offset:2px;border-radius:14px}
.nw-ev-n{font:700 11.5px/1 var(--sans);padding:4px 8px;border-radius:9px;background:var(--soft);color:var(--mute)}
.nw-ev-v{width:16px;height:16px;margin-left:auto;color:var(--mute);transition:transform .18s}.nw-events[open] .nw-ev-v{transform:rotate(90deg)}
.nw-ev-p{flex-basis:100%;font-weight:400;font-size:13px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nw-events[open] .nw-ev-p{display:none}
.nw-ev{padding:12px 14px;border-top:1px solid var(--line)}
.nw-ev-m{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12.5px;color:var(--mute);margin-bottom:5px}
.nw-ev-d{font:700 12px/1 var(--sans);padding:5px 9px;border-radius:10px;background:var(--acc);color:var(--on)}
.nw-ev-r{font:600 12px/1 var(--sans);padding:4px 8px;border-radius:10px;border:1px solid var(--line);color:var(--ink)}
.nw-ev h4{font:650 16px/1.3 var(--ff,Literata,serif);margin:0 0 3px}.nw-ev p{margin:0 0 9px;font-size:14px;line-height:1.45;color:var(--mute)}
.nw-ev .nw-chip{min-height:44px;border-radius:22px}
.nw-tabs{display:flex;gap:6px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;margin:0 0 10px;position:relative}
.nw-tabs::-webkit-scrollbar{display:none}
.nw-tabs .nw-pill{flex:none;min-height:44px;border-radius:22px;white-space:nowrap}
.nw-fresh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px;font-size:13px;color:var(--mute)}
.nw .nw-fresh .nw-refresh{flex:none;min-height:44px;min-width:44px;border-radius:22px}
.nw-refresh:disabled{opacity:.55}
.nw-sec{margin:0 0 24px}
.nw-sec h2{font:650 13px/1.2 var(--sans);letter-spacing:.07em;text-transform:uppercase;color:var(--acc);margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:baseline}
.nw-sec h2 span{font-weight:500;color:var(--mute);letter-spacing:0;text-transform:none;font-size:12.5px}
.nw-card{width:100%;text-align:left;display:block;padding:14px 16px;margin:0 0 10px;border-radius:14px;background:var(--card);border:1px solid var(--line);transition:transform .16s}
.nw-card.watched{border-color:color-mix(in srgb,var(--acc) 55%,var(--line))}
.nw-card:active{transform:scale(.985);background:var(--soft)}
.nw-card.seen{opacity:.76}
.nw-meta{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--mute);margin-bottom:6px;flex-wrap:wrap}
.nw-src{font-weight:700;color:var(--acc)}
.nw-done{margin-left:auto;color:var(--good);font-weight:700}
.nw-card h3{font:650 18px/1.3 var(--serif);margin:0 0 6px;color:var(--ink)}
.nw-card p{margin:0;font-size:14px;line-height:1.45;color:var(--mute);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.nw-empty{text-align:center;padding:36px 12px;color:var(--mute)}
.nw-empty .nw-btn{margin-top:14px}
.nw-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 20px;border-radius:22px;background:var(--acc);color:var(--on);font:700 14.5px/1 var(--sans)}
.nw-btn.q{background:var(--card);color:var(--ink);border:1px solid var(--line)}
.nw-btn:disabled{opacity:.55}
/* Reader view */
.nw-art{font:var(--fs,18px)/var(--lh,1.6) var(--ff,Literata,serif);-webkit-user-select:text;user-select:text}
.nw-kicker{font:600 12.5px/1.3 var(--sans);letter-spacing:.05em;text-transform:uppercase;color:var(--acc);margin:0 0 6px}
.nw-art h1{font:650 1.55em/1.2 var(--ff,Literata,serif);margin:0 0 8px}
.nw-by{font:400 13.5px/1.4 var(--sans);color:var(--mute);margin:0 0 16px;padding-bottom:14px;border-bottom:1px solid var(--line)}
.nw-actions{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px;font-family:var(--sans)}
.nw-pill{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 14px;border-radius:20px;background:var(--card);border:1px solid var(--line);font:600 14px/1 var(--sans);color:var(--ink)}
.nw-pill.lit{background:color-mix(in srgb,#ffd44d 24%,var(--card));border-color:#c98a00}
.nw-pill.on{background:var(--acc);color:var(--on);border-color:var(--acc)}
.nw-pill svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.nw-pill.lit svg{fill:#ffd44d;stroke:#c98a00}
.nw-learn-box{margin:0 0 18px;padding:12px 14px;border-radius:12px;background:var(--card);border:1px solid var(--line);font-family:var(--sans)}
.nw-learn-box .nw-llab{font:700 12px/1.2 var(--sans);letter-spacing:.05em;text-transform:uppercase;color:var(--mute);margin:0 0 8px}
.nw-body p{margin:0 0 .9em}.nw-body h2,.nw-body h3{font:650 1.15em/1.3 var(--ff,Literata,serif);margin:1.3em 0 .45em}.nw-body ul{margin:0 0 .95em;padding-left:1.3em}.nw-body li{margin:0 0 .35em}.nw-body blockquote{margin:.9em 0;padding:.2em 0 .2em 14px;border-left:3px solid var(--line);color:var(--mute)}
.nw-note{font:400 13.5px/1.45 var(--sans);color:var(--mute);margin:14px 0;padding:10px 14px;border-radius:10px;background:var(--card);border:1px solid var(--line)}
/* Bulb deep simplification box */
.nw-bulb-box{font:var(--fs,18px)/var(--lh,1.6) var(--ff,Literata,serif);-webkit-user-select:text;user-select:text}
.nw-bulb-banner{display:flex;align-items:center;gap:8px;font:600 13px/1.35 var(--sans);color:var(--mute);background:color-mix(in srgb,#ffd44d 14%,var(--card));border:1px solid color-mix(in srgb,#c98a00 45%,var(--line));border-radius:12px;padding:10px 14px;margin:0 0 18px}
.nw-bulb-box h2,.nw-bulb-box h3{font:700 1.08em/1.3 var(--sans);color:var(--acc);margin:1.35em 0 .5em;padding-bottom:4px;border-bottom:1px solid var(--line)}
.nw-bulb-box h2:first-child,.nw-bulb-box h3:first-child{margin-top:0}
.nw-bulb-box p{margin:0 0 .85em}
.nw-bulb-box ul{margin:0 0 1em;padding-left:1.25em}
.nw-bulb-box li{margin:0 0 .5em;line-height:1.55}
.nw-bulb-box strong{color:var(--ink)}
/* Inline Gemini Q&A */
.nw-qa{margin-top:26px;padding-top:18px;border-top:1px solid var(--line);font-family:var(--sans)}
.nw-qa h3{font:700 15px/1.3 var(--sans);margin:0 0 6px;color:var(--ink)}
.nw-qa .nw-hint{font-size:13.5px;color:var(--mute);margin:0 0 12px;line-height:1.4}
.nw-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}
.nw-chip{min-height:38px;padding:0 12px;border-radius:19px;background:var(--card);border:1px solid var(--line);font:600 13.5px/1 var(--sans);color:var(--ink);text-align:left}
.nw-chip:active{background:var(--soft)}
.nw-line h3{font:700 16px/1.3 var(--sans);margin:4px 0 10px}
.nw-line{margin:0 0 18px}
.nw-tl{list-style:none;margin:0 0 12px;padding:0 0 0 14px;border-left:2px solid var(--line)}
.nw-tl li{position:relative;padding:0 0 12px}
.nw-tl li::before{content:"";position:absolute;left:-20px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--card);border:2px solid var(--acc);box-sizing:border-box}
.nw-tl li.now::before{background:var(--acc)}
.nw-tl b{display:block;font:600 12.5px/1.6 var(--sans);color:var(--dim)}
.nw-tl b:empty{display:none}
.nw-tl button{display:block;width:100%;text-align:left;background:none;border:0;padding:3px 0;font:500 15px/1.4 var(--sans);color:var(--ink);min-height:36px}
.nw-tl small{display:block;color:var(--dim);font-size:12.5px}
.nw-tl span{font:600 15px/1.4 var(--sans)}
.nw-form{display:flex;gap:8px;align-items:center}
.nw-form input{flex:1;min-height:44px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:0 12px;font-size:15.5px}
.nw-thread{margin-top:14px;display:flex;flex-direction:column;gap:12px}
.nw-turn{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;-webkit-user-select:text;user-select:text}
.nw-turn .nw-q{font:700 14px/1.35 var(--sans);color:var(--acc);margin:0 0 8px}
.nw-turn .nw-a{font:15.5px/1.55 var(--sans);color:var(--ink)}
.nw-turn .nw-a p{margin:0 0 8px}.nw-turn .nw-a p:last-child{margin-bottom:0}.nw-turn .nw-a ul{margin:0 0 8px;padding-left:1.25em}.nw-turn .nw-a li{margin:0 0 4px}
.nw-status{font:500 14px/1.4 var(--sans);color:var(--mute);padding:8px 0}
.nw-foot{font:400 12.5px/1.45 var(--sans);color:var(--mute);margin:20px 0 0;padding-top:12px;border-top:1px solid var(--line)}
`;

const I_BACK = '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>';
const I_AA = '<svg viewBox="0 0 24 24"><path d="M4 18l4.5-12L13 18M5.8 14h5.4M15.5 11.5c1-.8 3.5-.8 3.5 1.3V18M19 14.5c-2.8 0-4 1-4 2.2 0 1.2 1.2 1.6 2.3 1.4 1-.2 1.7-.9 1.7-1.7"/></svg>';
const I_BULB = '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>';
const I_ASK = '<svg viewBox="0 0 24 24"><path d="M12 3l1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
const I_MIC = '<svg viewBox="0 0 24 24"><path d="M12 3.5a2.8 2.8 0 0 0-2.8 2.8v5a2.8 2.8 0 0 0 5.6 0v-5A2.8 2.8 0 0 0 12 3.5zM5.8 11a6.2 6.2 0 0 0 12.4 0M12 17.2V21"/></svg>';
const I_LINE = '<svg viewBox="0 0 24 24"><path d="M6 4v16M6 7h12M6 12.5h8M6 18h11"/></svg>';
const I_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>';
const I_STOP = '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

const JUNK_URL = /\/(videos?|podcasts?|photos?|photogallery|slideshows?|web-stories|live-blog|liveblog|quiz|games?|crossword|horoscope)\b/i;
const FLUFF = /\b(horoscope|zodiac|cricket|ipl|bollywood|hollywood|recipe|box office|celebrity|big boss|bigg boss|dating|wedding|fashion week|weather forecast|astrology)\b/i;
const FIN_BOOST = /\b(rbi|sebi|fed|federal reserve|ecb|boj|imf|world bank|nifty|sensex|stock|stocks|share|shares|market|markets|equity|bond|bonds|yield|repo|rate|rates|inflation|cpi|gdp|rupee|dollar|currency|forex|ipo|fii|dii|mutual fund|etf|bank|banks|banking|loan|credit|tax|gst|budget|fiscal|tariff|tariffs|trade|export|import|oil|crude|gold|silver|earnings|profit|revenue|quarter|q[1-4]|fy\d\d|economy|economic|recession|central bank|treasury|merger|acquisition|startup|funding|regulator|policy|dividend|buyback)\b/i;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n[k] = v;
    else if (k === 'hidden') n.hidden = !!v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c != null && c !== false) n.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return n;
};

const stripHtml = (s) => {
  if (!s) return '';
  const d = new DOMParser().parseFromString(String(s), 'text/html');
  return (d.body?.textContent || '').replace(/\s+/g, ' ').trim();
};

const normHttps = (u) => {
  try {
    const p = new URL(String(u || '').trim());
    if (p.protocol === 'http:') p.protocol = 'https:';
    if (p.protocol !== 'https:') return '';
    for (const k of [...p.searchParams.keys()]) if (/^(utm_|at_|fbclid|gclid|ocid|ref|source)/i.test(k)) p.searchParams.delete(k);
    return p.href;
  } catch { return ''; }
};

const storyId = (u) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u.charCodeAt(i), 0x01000193);
  return 'n' + (h >>> 0).toString(36);
};

const titleWords = (t) => new Set((String(t || '').toLowerCase().match(/[a-z0-9]{4,}/g) || []).filter((w) => !['with', 'from', 'that', 'this', 'will', 'have', 'been', 'over', 'into', 'amid', 'says', 'after', 'more', 'than', 'what', 'when', 'your', 'about', 'their'].includes(w)));
export const similarTitle = (a, b) => {
  const wa = titleWords(a), wb = titleWords(b);
  if (!wa.size || !wb.size) return false;
  let same = 0;
  for (const w of wa) if (wb.has(w)) same++;
  return same / Math.min(wa.size, wb.size) >= 0.55;
};

const relTime = (ms) => {
  if (!ms) return '';
  const mins = Math.max(1, Math.round((Date.now() - ms) / 6e4));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const prettyDay = (dStr) => {
  try {
    const [y, m, d] = dStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  } catch { return dStr; }
};

async function webFetch(u) {
  const r = await fetch('/_web?max=6000000&u=' + encodeURIComponent(u), { cache: 'no-store' }).catch(() => null);
  if (!r?.ok) throw { code: navigator.onLine === false ? 'offline' : 'web' };
  return new TextDecoder('utf-8').decode(await r.arrayBuffer());
}

export function parseRss(xml, source, region) {
  const safeXml = String(xml || '').replace(/^\s+/, '').replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/gi, '&amp;');
  const d = new DOMParser().parseFromString(safeXml, 'text/xml');
  if (d.querySelector('parsererror')) return [];
  const g = (e, name) => [...e.children].find((x) => x.localName === name)?.textContent?.trim() || '';
  const out = [];
  for (const e of d.querySelectorAll('item,entry')) {
    const rawLink = g(e, 'link') || [...e.children].find((x) => x.localName === 'link')?.getAttribute('href') || '';
    const link = normHttps(rawLink);
    const title = stripHtml(g(e, 'title'));
    if (!link || !title || title.length < 18 || JUNK_URL.test(link) || FLUFF.test(title)) continue;
    const summary = stripHtml(g(e, 'description') || g(e, 'summary')).slice(0, 320);
    const when = g(e, 'pubDate') || g(e, 'published') || g(e, 'updated');
    const at = Date.parse(/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(when) ? when.replace(' ', 'T') + 'Z' : when) || 0;
    out.push({ id: storyId(link), region, source, title, summary, link, at });
  }
  return out;
}

/** Google News, one question; its headlines end with the paper's name. */
export const search = async (q) => parseRss(await webFetch(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`), 'Google News', 'global').map((x) => { const m = x.title.match(/^(.*\S)\s+-\s+([^-]{2,40})$/); return m ? { ...x, title: m[1], source: m[2], summary: '' } : { ...x, summary: '' }; });

export function pickTop(items, count = 5, now = Date.now()) {
  const seenUrl = new Set(), uniq = [];
  const scored = items.map((it) => {
    const ageH = it.at ? Math.max(0, (now - it.at) / 36e5) : 18;
    const fresh = Math.max(0, 48 - ageH) / 48;
    const finHits = (it.title.match(new RegExp(FIN_BOOST.source, 'gi')) || []).length * 2 + (it.summary.match(new RegExp(FIN_BOOST.source, 'gi')) || []).length;
    const rbiPenalty = it.source === 'RBI' && /weekly statistical supplement|money market operations|auction result/i.test(it.title) ? -6 : 0;
    return { ...it, _s: fresh * 5 + Math.min(8, finHits) + (it.summary.length > 40 ? 1 : 0) + rbiPenalty };
  }).sort((a, b) => b._s - a._s || (b.at || 0) - (a.at || 0));

  for (const it of scored) {
    if (seenUrl.has(it.link) || uniq.some((u) => similarTitle(u.title, it.title))) continue;
    seenUrl.add(it.link);
    uniq.push(it);
  }
  const picked = [], bySrc = new Map(), rest = [];
  for (const it of uniq) {
    const n = bySrc.get(it.source) || 0;
    if (n < 2 && picked.length < count) { bySrc.set(it.source, n + 1); picked.push(it); }
    else rest.push(it);
  }
  for (const it of rest) if (picked.length < count) picked.push(it);
  return picked.map(({ _s, ...x }) => x);
}

export function pickCommodity(items, key, count = 5, now = Date.now()) {
  const { re } = COMMODITIES[key];
  const scored = items.map((it) => {
    const inTitle = re.test(it.title), inSum = (String(it.summary).match(new RegExp(re.source, 'gi')) || []).length;
    if ((!inTitle && inSum < 2) || COMM_JUNK.test(it.title) || (it.at && now - it.at > 10 * 864e5)) return null;
    const fresh = Math.max(0, 72 - (it.at ? Math.max(0, (now - it.at) / 36e5) : 36)) / 72;
    return { ...it, _s: fresh * 10 + (inTitle ? 6 : 0) + Math.min(4, (it.title.match(MARKET_WORDS) || []).length) + (it.summary.length > 40 ? 1 : 0) };
  }).filter(Boolean).sort((a, b) => b._s - a._s || (b.at || 0) - (a.at || 0));
  const uniq = [];
  for (const it of scored) if (!uniq.some((u) => u.link === it.link || similarTitle(u.title, it.title))) uniq.push(it);
  const picked = [], per = new Map();
  for (const it of uniq) { const n = per.get(it.source) || 0; if (n < 2 && picked.length < count) { per.set(it.source, n + 1); picked.push(it); } }
  for (const it of uniq) if (picked.length < count && !picked.includes(it)) picked.push(it);
  return picked.map(({ _s, ...x }) => x);
}

function readCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (c && typeof c === 'object' && Array.isArray(c.india) && Array.isArray(c.global)) return { ...c, tabs: c.tabs || {} };
  } catch { /* ignore */ }
  return null;
}

function writeCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* ignore */ }
}

const stories = (ed) => [...(ed?.india || []), ...(ed?.global || []), ...Object.values(ed?.tabs || {}).flatMap((t) => t.items || [])];
const emptyEd = () => ({ day: '', at: 0, india: [], global: [], tabs: {}, read: {} });

// what this device shows: its own copy joined with the one that came from Drive, the newest of each tab
function current() {
  const local = readCache(), synced = S.marks.get('cfg-news');
  if (!synced) return local;
  const joined = More.joinNews(local, synced);
  if (local && JSON.stringify(More.joinNews(local)) === JSON.stringify(joined)) return local;
  const next = { ...joined, read: local?.read || {} };
  writeCache(next);
  dropOld(local, next);
  return next;
}

async function publish(ed) {
  if (!S.booted) return;
  const had = S.marks.get('cfg-news'), next = More.joinNews(had, ed);
  if (had && JSON.stringify(next) === JSON.stringify(More.joinNews(had))) return;
  await S.save('marks', 'cfg-news', { t: 'cfg', book: '-', ...next }).catch(() => {});
  ctx?.syncSoon?.();
}

// saved article texts and audio scripts of stories that are no longer shown anywhere
function dropOld(before, after) {
  if (!(S.booted || S.light) || !before) return;
  const live = new Set(stories(after).map((x) => x.id));
  for (const old of stories(before)) if (!live.has(old.id)) S.dropFile('news:' + old.id).catch(() => {});
  if (before.at && before.at !== after.at) S.dropFile(briefKey(before)).catch(() => {});
}
const briefKey = (ed) => `news:brief:${ed.day}:${ed.at}`;

// before fetching a different set of stories, give Drive a moment to hand over the other device's
const pull = () => Promise.race([Promise.resolve((ctx?.syncNow || window.__ns?.syncNow)?.()).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);

export function isRead(id) {
  const m = More.items('newsread')[id];
  if (m) return !!m.r;
  if (readCache()?.read?.[id]) return true;
  try { return !!JSON.parse(localStorage.getItem(LOG_KEY) || '{}')?.[id]; } catch { return false; }
}

// reads noted before they synced move into the synced list once, keeping when they were read
async function moveOldReads() {
  if (!S.booted || localStorage.getItem(MOVED_KEY)) return;
  let log = {};
  try { log = JSON.parse(localStorage.getItem(LOG_KEY) || '{}') || {}; } catch { /* nothing readable to move */ }
  const have = More.items('newsread'), add = Object.entries(log).filter(([k]) => !Object.hasOwn(have, k)).map(([k, at]) => [k, { r: 1, at: Number(at) || 1 }]);
  if (add.length) {
    try { await S.save('marks', 'cfg-newsread', { t: 'cfg', book: '-', items: More.trimRead({ ...Object.fromEntries(add), ...More.items('newsread') }) }); } catch { return; }
    ctx?.syncSoon?.();
  }
  try { localStorage.setItem(MOVED_KEY, '1'); } catch { /* tried again next time */ }
}

async function setRead(id, on) {
  const had = More.items('newsread')[id];
  if (had && !!had.r === on) return;
  await More.setItem('newsread', id, { r: on ? 1 : 0 });
  ctx?.syncSoon?.();
}

function recordRead(id) {
  try {
    const log = JSON.parse(localStorage.getItem(LOG_KEY) || '{}') || {};
    if (!log[id]) {
      log[id] = Date.now();
      const entries = Object.entries(log);
      if (entries.length > 1000) {
        entries.sort((a, b) => b[1] - a[1]);
        localStorage.setItem(LOG_KEY, JSON.stringify(Object.fromEntries(entries.slice(0, 1000))));
      } else {
        localStorage.setItem(LOG_KEY, JSON.stringify(log));
      }
    }
  } catch { /* ignore */ }
}

let ctx = null, host = null, shadow = null, topBar = null, scroller = null, wrap = null;
let selBar = null, explainBtn = null, compBtn = null, copyBtn = null, selData = null;
let view = null, curStory = null, curArticle = null, bulbOn = false, bulbBusy = false, storyRun = 0;
let bulbAc = null, askAc = null, askHistory = [], loadingEdition = null, morningTimer = null;
let audioRun = null, audioRate = 1, eventsOpen = false, syncWaiting = false;
let playBrief = null, tab = 'finance', homeSig = '', syncReadUi = () => {};
const loadingTabs = new Map(), refreshing = new Set();

function stopBriefAudio() {
  const r = audioRun;
  if (!r) return;
  audioRun = null;
  r.ac?.abort();
  try { window.Native?.hush?.(); } catch { /* ignore */ }
  try { window.speechSynthesis?.cancel?.(); } catch { /* ignore */ }
  r.done?.(null);
  r.onStop?.();
  if (syncWaiting) queueMicrotask(() => { if (syncWaiting && view === 'home' && !audioRun) { syncWaiting = false; synced(); } }); // what arrived while it was reading
}

function speakLine(text, rate) {
  return new Promise((done) => {
    if (window.Native?.speak) {
      const id = 'nb' + Date.now() + Math.random().toString(36).slice(2, 6);
      const prev = window.__spoke;
      window.__spoke = (x, ok) => { if (x === id) { window.__spoke = prev; done(ok); } else prev?.(x, ok); };
      if (audioRun) audioRun.done = (v) => { window.__spoke = prev; done(v); };
      window.Native.speak(id, text, rate);
    } else if (window.speechSynthesis && typeof SpeechSynthesisUtterance === 'function') {
      const u = new SpeechSynthesisUtterance(text); u.rate = rate;
      u.onend = () => done(true); u.onerror = () => done(false);
      if (audioRun) audioRun.done = (v) => done(v);
      window.speechSynthesis.speak(u);
    } else {
      done(false);
    }
  });
}

function fallbackBriefScript(ed) {
  const parts = ['Good morning. Here is your finance briefing.'];
  if (ed.india.length) {
    parts.push('First, the top five stories from India.');
    ed.india.forEach((s, i) => parts.push(`Number ${i + 1}: ${s.title}. ${s.summary ? s.summary.split(/(?<=[.!?])\s+/)[0] : ''}`));
  }
  if (ed.global.length) {
    parts.push('Now, the top five global finance stories.');
    ed.global.forEach((s, i) => parts.push(`Number ${i + 1}: ${s.title}. ${s.summary ? s.summary.split(/(?<=[.!?])\s+/)[0] : ''}`));
  }
  parts.push('Open any story to tap the bulb for a full breakdown of every term, instrument, regulator and market impact.');
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

// the words of the spoken briefing: kept on this device, so it plays without internet once it is made
let scriptJob = null, scriptKey = '';
export function briefScript(ed) { // one job for all who wait for it: pressing Stop does not end it
  const key = briefKey(ed); if (scriptJob && scriptKey === key) return scriptJob; scriptKey = key;
  const job = scriptJob = (async () => {
    const had = await ctx?.S?.getFile?.(key).catch(() => null); if (typeof had === 'string' && had.length >= 80) return had;
    try {
      const AI = await import('./ai.js');
      if (AI.hasConsent() === true && navigator.onLine !== false) {
        const list = (l) => l.map((s, i) => `${i + 1}. ${s.title} (${s.source}) — ${s.summary}`);
        const r = await AI.streamExplain({ mode: 'brief', title: `Finance briefing ${ed.day}`, text: ['INDIA TOP 5:', ...list(ed.india), '\nGLOBAL TOP 5:', ...list(ed.global)].join('\n') });
        if (r?.text?.trim().length > 100) { const t = r.text.replace(/[*#_`]/g, '').replace(/\s+/g, ' ').trim(); await ctx?.S?.putFile?.(key, t).catch(() => {}); return t; }
      }
    } catch { /* the headlines are read out instead */ }
    return fallbackBriefScript(ed);
  })().finally(() => { if (scriptJob === job) scriptJob = null; });
  return job;
}

function readDisplay() {
  let d = {};
  try { d = { ...ctx?.getDisplay?.(), ...JSON.parse(localStorage.getItem('ns-display') || '{}') }; } catch { d = ctx?.getDisplay?.() || {}; }
  return d;
}

function applyTheme() {
  if (!host) return;
  const d = readDisplay();
  const paper = THEMES[d.paper] ? d.paper : 'paper';
  const [bg, card, soft, ink, mute, line, good, bad, acc, on] = THEMES[paper];
  host.dataset.paper = paper;
  const st = host.style;
  st.setProperty('--bg', bg); st.setProperty('--card', card); st.setProperty('--soft', soft);
  st.setProperty('--ink', ink); st.setProperty('--mute', mute); st.setProperty('--line', line);
  st.setProperty('--good', good); st.setProperty('--bad', bad); st.setProperty('--acc', acc); st.setProperty('--on', on);
  st.setProperty('--fs', (d.size || 18) + 'px'); st.setProperty('--lh', String(d.lh || 1.6));
  st.setProperty('--ff', FONTS[d.font] || FONTS.Literata); st.setProperty('--m', (d.m || 20) + 'px');
  const rs = getComputedStyle(document.documentElement);
  for (const k of ['--st', '--sr', '--sb', '--sl']) st.setProperty(k, rs.getPropertyValue(k) || '0px');
}

function hideSel() {
  selData = null;
  if (selBar) selBar.hidden = true;
}

const regionName = (r) => COMMODITIES[r]?.name || (r === 'india' ? 'India Finance' : 'Global Finance');

function checkSel() {
  if (view !== 'story' || !curStory) return hideSel();
  const sl = document.getSelection();
  const text = sl && !sl.isCollapsed ? String(sl).replace(/\s+/g, ' ').trim() : '';
  const node = sl?.anchorNode;
  if (!text || !node || node === host || !host.contains(node)) return hideSel();
  const nEl = node.nodeType === 1 ? node : node.parentElement;
  if (nEl?.closest('input,textarea,button')) return hideSel();
  const full = curArticle?.text || curStory.summary || '';
  const idx = full.indexOf(text);
  const block = nEl?.closest('p,li,h1,h2,h3,blockquote,.nw-a') || wrap;
  const local = (block?.textContent || '').replace(/\s+/g, ' ').trim();
  const lIdx = local.indexOf(text);
  selData = {
    text,
    company: More.maybeCompany(text),
    meta: {
      news: liveFor, title: curStory.title,
      author: curStory.source,
      chapter: regionName(curStory.region) + ' News',
      about: `A ${COMMODITIES[curStory.region] ? COMMODITIES[curStory.region].name + ' market' : 'finance'} news story from ${curStory.source}. Explain any security, financial instrument, governing body, person, company, or market impact in plain words.`,
      before: idx >= 0 ? full.slice(Math.max(0, idx - 900), idx).trim() : (lIdx >= 0 ? local.slice(0, lIdx).trim() : ''),
      after: idx >= 0 ? full.slice(idx + text.length, idx + text.length + 700).trim() : (lIdx >= 0 ? local.slice(lIdx + text.length).trim() : ''),
    },
  };
  explainBtn.hidden = typeof window.__explain !== 'function';
  compBtn.hidden = !selData.company || !ctx?.lookupOn?.();
  selBar.hidden = false;
}

function ensureHost() {
  if (host) return;
  host = document.getElementById('news');
  if (!host) { host = document.createElement('section'); host.id = 'news'; host.hidden = true; document.body.append(host); }
  if (!document.getElementById('nw-body-css')) {
    const st = document.createElement('style'); st.id = 'nw-body-css'; st.textContent = BODY_CSS; document.head.append(st);
  }
  shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${CSS}${Lock.CSS}</style><div class="shell"><header class="top"></header><div class="scroll"><div class="in"><slot></slot></div></div></div><div class="sel-bar" hidden></div>`;
  topBar = shadow.querySelector('.top');
  scroller = shadow.querySelector('.scroll');
  wrap = document.createElement('div'); wrap.className = 'nw';
  host.replaceChildren(wrap);

  selBar = shadow.querySelector('.sel-bar');
  const stop = (e) => e.preventDefault();
  explainBtn = el('button', { type: 'button', 'data-free': '', onpointerdown: stop, onmousedown: stop, onclick: () => {
    const d = selData; if (!d) return;
    document.getSelection()?.removeAllRanges(); hideSel();
    window.__explain?.(d.text, d.meta);
  } }, 'Explain');
  compBtn = el('button', { type: 'button', hidden: true, onpointerdown: stop, onmousedown: stop, onclick: () => {
    const d = selData; if (!d?.company) return;
    document.getSelection()?.removeAllRanges(); hideSel();
    ctx?.companySheet?.(d.company);
  } }, 'Company');
  copyBtn = el('button', { type: 'button', onpointerdown: stop, onmousedown: stop, onclick: () => {
    const d = selData; if (!d) return;
    ctx?.copy?.(d.text); document.getSelection()?.removeAllRanges(); hideSel();
  } }, 'Copy');
  selBar.append(explainBtn, compBtn, copyBtn);

  document.addEventListener('selectionchange', () => {
    if (!host || host.hidden || view !== 'story') return;
    checkSel();
  });
  new MutationObserver(() => { if (!host.hidden) applyTheme(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-paper', 'style'] });
  window.addEventListener('resize', () => { if (!host.hidden) applyTheme(); });
}

function setHeader(title, rightBtns = [], onBack = () => back()) {
  topBar.replaceChildren();
  const b = el('button', { type: 'button', class: 'ic', 'aria-label': 'Back', onclick: onBack });
  b.innerHTML = I_BACK;
  const h = el('b', {}, title);
  const aa = el('button', { type: 'button', class: 'ic', 'aria-label': 'Display settings', onclick: () => ctx?.aaSheet?.() });
  aa.innerHTML = I_AA;
  topBar.append(b, h, ...rightBtns, aa);
}

export async function ensureEdition(now = Date.now(), { force = false } = {}) {
  const today = editionDay(now), has = (e) => e && e.day >= today && (e.india.length || e.global.length);
  let cached = current();
  if (!force && has(cached)) { publish(cached); return cached; }
  if (loadingEdition && !force) return loadingEdition;
  await loadingEdition; // Refresh means now: not a load that was already under way
  if (navigator.onLine === false) return cached || { ...emptyEd(), day: today, offline: true };

  loadingEdition = (async () => {
    if (!force) { await pull(); cached = current(); if (has(cached)) return cached; }
    const fetchRegion = async (region) => {
      const lists = await Promise.all(FEEDS[region].map((f) => webFetch(f.u).then((xml) => parseRss(xml, f.name, region)).catch(() => [])));
      return pickTop(lists.flat(), 5, now);
    };
    const [india, global] = await Promise.all([fetchRegion('india'), fetchRegion('global')]);
    if (!force && has(current())) return current(); // Drive brought today's edition while the feeds were loading
    if (!india.length && !global.length) return cached?.at ? { ...cached, failed: true } : { ...emptyEd(), ...cached, day: today, failed: true };
    const before = current() || emptyEd(), keep = (list, old) => list.length || before.day < today ? list : old; // one region failing does not empty it
    const next = { ...before, day: before.day > today ? before.day : today, at: Math.max(Date.now(), (before.at || 0) + 1), india: keep(india, before.india), global: keep(global, before.global) }, read = {};
    for (const x of stories(next)) if (before.read?.[x.id]) read[x.id] = 1;
    next.read = read;
    writeCache(next);
    dropOld(before, next);
    await publish(next);
    return next;
  })().finally(() => { loadingEdition = null; });
  return loadingEdition;
}

// one commodity's Top 5; returns { day, at, items, failed? }
export async function ensureTab(key, now = Date.now(), { force = false, quiet = false } = {}) {
  const today = editionDay(now), get = () => current()?.tabs?.[key], has = (t) => t && t.day >= today && t.items.length;
  let had = get();
  if (!force && has(had)) { publish(current()); return had; }
  if (loadingTabs.has(key) && !force) return loadingTabs.get(key);
  await loadingTabs.get(key);
  if (navigator.onLine === false) return had || { day: today, at: 0, items: [], offline: true };

  const run = (async () => {
    if (!force && !quiet) { await pull(); had = get(); if (has(had)) return had; }
    const c = COMMODITIES[key];
    const lists = await Promise.all(c.feeds.map((f) => webFetch(f.u).then((xml) => parseRss(xml, f.name, key)).catch(() => [])));
    let items = pickCommodity(lists.flat(), key, 5);
    if (items.length < 5) {
      const extra = await webFetch(gnews(c.q)).then((xml) => parseRss(xml, 'Google News', key)).catch(() => []);
      for (const x of extra) { const m = x.title.match(/^(.*\S)\s+-\s+([^-]{2,40})$/); if (m) { x.title = m[1]; x.source = m[2]; } x.summary = ''; }
      items = [...items, ...pickCommodity(extra, key, 10).filter((x) => !items.some((y) => similarTitle(x.title, y.title)))].slice(0, 5);
    }
    if (!force && has(get())) return get(); // Drive brought today's Top 5 meanwhile
    if (!items.length) return had ? { ...had, failed: true } : { day: today, at: 0, items: [], failed: true };
    const before = current() || emptyEd(), part = { day: had?.day > today ? had.day : today, at: Math.max(Date.now(), (before.tabs?.[key]?.at || 0) + 1), items };
    const next = { ...before, tabs: { ...before.tabs, [key]: part } };
    writeCache(next);
    dropOld(before, next);
    if (!quiet) await publish(next);
    return part;
  })().finally(() => { loadingTabs.delete(key); });
  loadingTabs.set(key, run);
  return run;
}

function scheduleNext6am() {
  clearTimeout(morningTimer);
  const now = new Date(), next = new Date(now);
  next.setHours(6, 0, 2, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  const ms = Math.min(next - now, 24 * 36e5);
  morningTimer = setTimeout(() => { checkMorning(); scheduleNext6am(); }, ms);
}

export async function checkMorning(now = Date.now()) {
  const today = editionDay(now), cached = current();
  if (cached?.day >= today && (cached.india.length || cached.global.length)) return false;
  if (navigator.onLine === false) return false;
  const ed = await ensureEdition(now);
  if (host && !host.hidden && view === 'home') { if (tab === 'finance') takeIn(ed, ed.at); else loadAndRenderHome(); }
  return ed?.day >= today && (ed.india.length > 0 || ed.global.length > 0);
}

function watchSheet(onDone) {
  const sheetOpen = () => !document.getElementById('sheet')?.hidden;
  const addName = async (raw) => {
    const name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (name.length < 2) return;
    await More.setItem('watch', name.toLowerCase(), { name });
    ctx?.syncSoon?.();
    if (sheetOpen()) watchSheet(onDone);
    onDone?.();
    if (window.Native?.askTell && !Native.mayTell()) Native.askTell();
  };
  const inp = el('input', { type: 'text', placeholder: 'e.g. HDFC Bank, RBI, Nifty, Gold…', 'aria-label': 'Company, sector, or regulator', style: 'margin-top:12px', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); addName(inp.value); } } });
  const cur = watchList(), have = new Set(cur.map((x) => x.k));
  const addBtn = el('button', { class: 'btn', style: 'width:100%;margin-top:10px', onclick: () => addName(inp.value) }, 'Add to watchlist');
  const presets = WATCH_PRESETS.filter((p) => !have.has(p.toLowerCase()));
  ctx?.sheet?.('Watchlist & Radar',
    el('p', { class: 'dim' }, 'Stories matching your companies, sectors, commodities or regulators are highlighted in your 6 AM briefing and synced across your devices.'),
    inp, addBtn, ...Quiet.switches(el),
    presets.length ? el('div', { class: 'lab' }, 'Quick add') : null,
    presets.length ? el('div', { class: 'wrap' }, ...presets.map((p) => el('button', { class: 'chip', onclick: () => addName(p) }, '+ ' + p))) : null,
    cur.length ? el('div', { class: 'lab' }, 'Watching') : null,
    ...cur.map((w) => el('div', { class: 'it row' },
      el('button', { class: 'grow', style: 'text-align:left', onclick: () => { if (More.maybeCompany(w.name) && ctx?.lookupOn?.()) ctx.companySheet?.(w.name); } }, w.name),
      el('button', { class: 'chip', onclick: async () => { await More.dropItem('watch', w.k); ctx?.syncSoon?.(); if (sheetOpen()) watchSheet(onDone); onDone?.(); } }, 'Remove'))));
}

// Upcoming RBI, Fed, inflation, expiry and results dates: one closed line under the watchlist
function eventsStrip() {
  const list = upcomingEvents(); if (!list.length) return null;
  const chev = el('span', { class: 'nw-ev-v', 'aria-hidden': 'true' }); chev.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" style="display:block"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ask = (e) => window.__explain?.(e.title, {
    news: liveFor, title: 'Upcoming market events', author: '',
    about: `An upcoming market event for a reader in India: ${e.title} (${e.region}), ${e.est ? 'expected around' : 'on'} ${e.date}. Explain in plain words what it is, what to look for in the result, and how each outcome could move Nifty, bank shares, bonds, the rupee and gold.`,
    before: `${formatEventDate(e.date)} · ${e.region} · ${e.tag}.`, after: e.why,
  });
  return el('details', { class: 'nw-events', open: eventsOpen, ontoggle: (x) => { eventsOpen = x.target.open; } },
    el('summary', {}, el('span', {}, 'This Week’s Key Events'), el('span', { class: 'nw-ev-n' }, `${list.length} upcoming`), chev, el('span', { class: 'nw-ev-p' }, `${list[0].dateLabel}: ${list[0].title}`)),
    ...list.map((e) => el('div', { class: 'nw-ev' },
      el('div', { class: 'nw-ev-m' }, el('span', { class: 'nw-ev-d' }, e.dateLabel), el('span', { class: 'nw-ev-r' }, e.region), el('span', {}, [e.daysAway < 7 ? formatEventDate(e.date) : '', e.est ? 'expected date' : '', e.tag].filter(Boolean).join(' · '))),
      el('h4', {}, e.title), el('p', {}, e.why),
      typeof window.__explain === 'function' ? el('button', { type: 'button', class: 'nw-chip', 'aria-label': `Ask Gemini about ${e.title}`, onclick: () => ask(e) }, 'Ask Gemini') : null)));
}

const signature = (ed) => {
  const list = tab === 'finance' ? [...(ed?.india || []), ...(ed?.global || [])] : ed?.tabs?.[tab]?.items || [];
  return JSON.stringify([tab, editionDay(), tab === 'finance' ? ed?.at : ed?.tabs?.[tab]?.at, list.map((x) => x.id + (isRead(x.id) ? 1 : 0)), watchList().map((w) => w.k)]);
};

function card(it, wl) {
  const seen = isRead(it.id), hits = watchHits(it, wl);
  return el('button', { type: 'button', class: 'nw-card' + (seen ? ' seen' : '') + (hits.length ? ' watched' : ''), onclick: () => openStory(it) },
    el('div', { class: 'nw-meta' },
      el('span', { class: 'nw-src' }, it.source),
      it.at ? el('span', {}, '· ' + relTime(it.at)) : null,
      ...hits.slice(0, 2).map((w) => el('span', { class: 'nw-wbadge' }, '★ ' + w.name)),
      seen ? el('span', { class: 'nw-done' }, '✓ Read') : null),
    el('h3', {}, it.title),
    it.summary ? el('p', {}, it.summary) : null);
}

const section = (label, list, wl) => el('div', { class: 'nw-sec' },
  el('h2', {}, label, el('span', {}, `${list.length} ${list.length === 1 ? 'story' : 'stories'}`)),
  ...(list.length ? list.map((it) => card(it, wl)) : [el('p', { class: 'nw-status' }, 'No stories available in this section today.')]));

function tabBar() {
  return el('div', { class: 'nw-tabs', role: 'tablist', 'aria-label': 'News topic' }, ...TABS.map(([k, name]) =>
    el('button', { type: 'button', role: 'tab', class: 'nw-pill' + (k === tab ? ' on' : ''), 'data-tab': k, 'aria-selected': String(k === tab), onclick: () => { if (k === tab) return; tab = k; scroller.scrollTop = 0; loadAndRenderHome(); } }, name)));
}

function refreshRow(at) {
  const busy = refreshing.has(tab);
  const time = at ? new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  return el('div', { class: 'nw-fresh' },
    el('span', { role: 'status' }, time ? `Updated ${time}` : ''),
    el('button', { type: 'button', class: 'nw-pill nw-refresh', disabled: busy, onclick: () => refresh() }, busy ? 'Refreshing…' : '↻ Refresh'));
}

async function refresh() {
  const k = tab;
  if (refreshing.has(k)) return;
  if (navigator.onLine === false) return ctx?.toast?.('You are offline. Refresh works once you are back online.');
  refreshing.add(k); tried.clear();
  const paint = () => { if (host && !host.hidden && view === 'home' && tab === k) renderHome(current(), true); };
  paint();
  let r;
  try { r = k === 'finance' ? await ensureEdition(Date.now(), { force: true }) : await ensureTab(k, Date.now(), { force: true }); }
  finally { refreshing.delete(k); }
  if (r?.failed) ctx?.toast?.('Could not reach the news feeds just now.');
  paint();
}

// put a rendered home on screen, keeping the tab bar where it was slid to
function paintHome(...nodes) {
  const x = wrap.querySelector('.nw-tabs')?.scrollLeft || 0, bar = tabBar();
  wrap.replaceChildren(bar, ...nodes.filter(Boolean));
  bar.scrollLeft = x;
  const on = bar.querySelector('.on');
  if (on && (on.offsetLeft < bar.scrollLeft || on.offsetLeft + on.offsetWidth > bar.scrollLeft + bar.clientWidth)) bar.scrollLeft = on.offsetLeft - 8;
}

function renderHome(ed, quiet = false) {
  Lock.set(false); view = 'home'; curStory = null; curArticle = null; bulbOn = false; bulbBusy = false; syncReadUi = () => {};
  bulbAc?.abort(); askAc?.abort(); stopBriefAudio(); hideSel();
  const comm = COMMODITIES[tab], part = comm ? ed?.tabs?.[tab] : ed;
  setHeader(comm ? `${comm.name} News` : 'Finance News', [], () => close());
  wrap.className = quiet ? 'nw' : 'nw enter';
  const top = scroller.scrollTop;
  if (!quiet) scroller.scrollTop = 0;
  homeSig = signature(ed);
  syncWaiting = false;

  const empty = comm ? !part?.items?.length : !ed || (!ed.india.length && !ed.global.length);
  if (empty) {
    const msg = navigator.onLine === false || part?.offline
      ? `You are offline. ${comm ? comm.name + ' news' : 'Today’s 6 AM finance briefing'} will load once you are back online.`
      : 'Could not reach the news feeds just now. Check your connection and try again.';
    paintHome(refreshRow(0), el('div', { class: 'nw-empty' },
      el('p', {}, msg),
      el('button', { type: 'button', class: 'nw-btn', onclick: () => loadAndRenderHome() }, 'Try again')));
    return;
  }

  const today = editionDay(), stale = part.day < today;
  const sub = stale
    ? `Showing the ${comm ? comm.name + ' news' : '6 AM briefing'} from ${prettyDay(part.day)} (Refresh fetches today’s)`
    : comm ? `${prettyDay(part.day)} · Top 5 ${comm.name}` : `6 AM morning briefing · ${prettyDay(ed.day)} · Top 5 India & Top 5 Global`;
  const wl = watchList();
  if (comm) {
    paintHome(
      refreshRow(part.at),
      el('p', { class: 'nw-sub' }, sub),
      section('Top 5', part.items, wl),
      el('p', { class: 'nw-foot' }, 'Refreshes each morning after 6:00 AM from free sources; Refresh fetches the latest now. Open any story to tap the bulb, ask Gemini, or select any term.'));
    if (quiet) scroller.scrollTop = top;
    return;
  }

  // 3-minute Morning Audio Briefing bar
  const audioLine = el('p', { class: 'nw-audio-line', hidden: true });
  const speedBtn = el('button', { type: 'button', class: 'nw-pill', hidden: true, onclick: () => {
    const rates = [1, 1.25, 1.5];
    audioRate = rates[(rates.indexOf(audioRate) + 1) % rates.length];
    speedBtn.textContent = audioRate + '×';
  } }, audioRate + '×');
  const playBtn = el('button', { type: 'button', class: 'nw-pill', onclick: () => toggleBriefAudio() });
  const setPlayUi = (on, status = '') => {
    playBtn.classList.toggle('on', on);
    playBtn.innerHTML = (on ? I_STOP : I_PLAY) + `<span>${on ? 'Stop briefing' : 'Listen to briefing (~3 min)'}</span>`;
    speedBtn.hidden = !on;
    audioLine.hidden = !status;
    if (status) audioLine.textContent = status;
  };
  setPlayUi(false);

  const toggleBriefAudio = playBrief = async () => {
    if (audioRun) return stopBriefAudio();
    const run = { ac: new AbortController(), onStop: () => setPlayUi(false) };
    audioRun = run;
    setPlayUi(true, 'Preparing your 3-minute audio briefing…');
    const script = await briefScript(ed);
    if (audioRun !== run) return;
    const sents = script.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length > 2);
    for (let i = 0; i < sents.length; i++) {
      if (audioRun !== run) return;
      setPlayUi(true, `${i + 1}/${sents.length} · ${sents[i]}`);
      const ok = await speakLine(sents[i], audioRate);
      if (audioRun !== run) return;
      if (ok === false) {
        stopBriefAudio();
        ctx?.toast?.('No reading voice is ready on this device.');
        return;
      }
    }
    stopBriefAudio();
  };

  // Watchlist & Impact Radar bar
  const allStories = [...ed.india, ...ed.global];
  const watchRow = el('div', { class: 'nw-watch' },
    el('button', { type: 'button', class: 'nw-pill', onclick: () => watchSheet(() => renderHome(current(), true)) }, wl.length ? `Watchlist (${wl.length})` : '+ Watchlist'),
    ...wl.map((w) => {
      const n = allStories.filter((s) => watchHits(s, [w]).length).length;
      return el('button', { type: 'button', class: 'nw-wtag' + (n ? ' hit' : ''), onclick: () => { if (More.maybeCompany(w.name) && ctx?.lookupOn?.()) ctx.companySheet?.(w.name); else watchSheet(() => renderHome(current(), true)); } },
        w.name + (n ? ` · ${n}` : ''));
    }));

  paintHome(
    refreshRow(ed.at),
    el('p', { class: 'nw-sub' }, sub),
    el('div', { class: 'nw-audio' }, el('div', { class: 'nw-audio-top' }, playBtn, speedBtn), audioLine),
    watchRow,
    eventsStrip(),
    section('India Finance', ed.india, wl),
    section('Global Finance', ed.global, wl),
    el('p', { class: 'nw-foot' }, 'Refreshes automatically every morning at 6:00 AM from free finance sources; Refresh fetches the latest now. Open any story to tap the bulb for a deep breakdown, jump to matching Course lessons, or select any term, instrument, regulator or company to ask Gemini.'));
  if (quiet) scroller.scrollTop = top;
}

const goHome = () => { renderHome(current()); loadAhead(); };
let homeRun = 0;
// newer stories arrived while older ones are on screen: never cuts off the briefing, never changes the cards under someone who has scrolled down
function takeIn(ed, at) {
  const same = signature(ed) === homeSig, far = scroller.scrollTop > 60;
  if (!same && !audioRun && !far) return renderHome(ed, true);
  wrap.querySelector('.nw-fresh')?.replaceWith(refreshRow(at));
  if (same) return;
  if (audioRun) { syncWaiting = true; return; }
  wrap.querySelector('.nw-new')?.remove();
  wrap.prepend(el('button', { type: 'button', class: 'nw-btn nw-new', style: 'position:sticky;top:8px;z-index:3;display:block;margin:0 auto 8px', onclick: goHome }, 'Today’s news is ready · Show'));
}

async function loadAndRenderHome() {
  const run = ++homeRun;
  view = 'home';
  const k = tab, comm = COMMODITIES[k];
  setHeader(comm ? `${comm.name} News` : 'Finance News', [], () => close());
  const cached = current(), part = comm ? cached?.tabs?.[k] : cached;
  if (part && part.day >= editionDay() && (comm ? part.items.length : part.india.length || part.global.length)) {
    renderHome(cached);
    publish(cached);
    loadAhead();
    return;
  }
  const old = !!part && !!(comm ? part.items.length : part.india.length || part.global.length);
  refreshing.add(k); // today's are on their way: Refresh need not fetch them twice
  if (old) renderHome(cached); // yesterday's stories at once, today's take their place
  else { wrap.className = 'nw'; homeSig = ''; paintHome(el('div', { class: 'nw-empty', role: 'status' }, el('p', {}, comm ? `Fetching ${comm.name} news…` : 'Preparing your 6 AM finance briefing…'))); }
  let got; try { got = comm ? await ensureTab(k) : await ensureEdition(); } finally { refreshing.delete(k); }
  if (run !== homeRun || !host || host.hidden || view !== 'home' || tab !== k) return;
  const ed = current();
  const some = (comm ? got.items.length : got.india.length || got.global.length) ? ed || got : null;
  if (old && some) takeIn(some, comm ? got.at : some.at); else renderHome(some);
  loadAhead();
}

// Drive brought something: show the newer edition and read marks without moving the reader
function synced() {
  if (ctx) moveOldReads();
  if (!host || host.hidden) return;
  if (view === 'story') return syncReadUi();
  if (view === 'home' && audioRun) syncWaiting = true;
  if (view !== 'home' || audioRun) return; // never cut off the briefing being read aloud
  const ed = current(), comm = COMMODITIES[tab];
  if (!(comm ? ed?.tabs?.[tab]?.items.length : ed?.india.length || ed?.global.length)) return;
  if (signature(ed) !== homeSig) renderHome(ed, true);
}

function extractBlocksFromHtml(html, fallbackSummary) {
  const blocks = [], seen = new Set();
  const push = (tag, raw) => {
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (t.length < 20 || seen.has(t)) return;
    if (/^(also read|read also|read more|subscribe|follow us|download the|sign up|watch:|click here|advertisement|share this)/i.test(t) && t.length < 180) return;
    seen.add(t);
    blocks.push({ tag, t });
  };
  try {
    const d = new DOMParser().parseFromString(html || '', 'text/html');
    // 1. Check JSON-LD articleBody before removing scripts (many Indian news sites put the full free text there)
    let jsonBody = '';
    for (const sc of d.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const walk = (o) => {
          if (!o || typeof o !== 'object') return;
          if (Array.isArray(o)) return o.forEach(walk);
          if (typeof o.articleBody === 'string' && o.articleBody.length > jsonBody.length) jsonBody = o.articleBody;
          for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v);
        };
        walk(JSON.parse(sc.textContent || ''));
      } catch { /* ignore */ }
    }
    if (d.body) {
      d.querySelectorAll('script,style,noscript,iframe,form,nav,footer,aside,button,input,svg,.advertisement,.ad,.promo').forEach((x) => x.remove());
      const a = new Readability(d.cloneNode(true), { charThreshold: 120 }).parse();
      if (a?.content) {
        const c = new DOMParser().parseFromString(a.content, 'text/html');
        for (const n of c.body.querySelectorAll('h2,h3,p,li,blockquote')) {
          if (n.closest('li') && n.tagName === 'P') continue;
          push(n.tagName.toLowerCase(), n.textContent);
          if (blocks.length >= 90) break;
        }
      }
      // 2. If Readability came up short, scan <article> / <main> paragraphs directly
      if (blocks.map((b) => b.t).join(' ').length < 600) {
        const scope = d.querySelector('article,main,[role="main"]') || d.body;
        for (const n of scope.querySelectorAll('h2,h3,p,blockquote')) {
          push(n.tagName.toLowerCase(), n.textContent);
          if (blocks.length >= 90) break;
        }
      }
    }
    // 3. If JSON-LD articleBody is significantly richer than DOM extraction, decode HTML/entities and preserve paragraph breaks
    const cleanJsonBody = jsonBody ? new DOMParser().parseFromString(jsonBody.replace(/<\/(?:p|div|h[1-6]|li|blockquote)>|<br\s*\/?>/gi, '\n\n'), 'text/html').body?.textContent?.trim() || '' : '';
    if (cleanJsonBody.length > blocks.map((b) => b.t).join(' ').length + 300) {
      blocks.length = 0; seen.clear();
      const paras = cleanJsonBody.split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z])/).reduce((acc, s) => {
        const last = acc.at(-1);
        if (last && last.length < 280) acc[acc.length - 1] = last + ' ' + s;
        else acc.push(s);
        return acc;
      }, []);
      for (const p of paras) push('p', p);
    }
  } catch { /* fallback below */ }
  const text = blocks.map((b) => b.t).join('\n\n');
  if (text.length >= 220) return { blocks, text, full: true };
  const sum = String(fallbackSummary || '').trim();
  const fb = sum ? [{ tag: 'p', t: sum }] : [];
  return { blocks: fb, text: sum, full: false };
}

// a story is loaded once: ahead of time or by the tap, whichever comes first, and stays ready in memory
const ready = new Map(), storyJobs = new Map(), tried = new Set(); // tried: gave no full text, not fetched ahead again until Refresh or a new connection
addEventListener('online', () => tried.clear());
const keepReady = (id, art) => { ready.delete(id); ready.set(id, art); if (ready.size > 60) ready.delete(ready.keys().next().value); return art; };
function fetchFullStory(item, ahead = false) {
  if (ready.has(item.id)) return Promise.resolve(ready.get(item.id));
  const under = storyJobs.get(item.id);
  if (under) { if (ahead === false) under.now(); return under.job; }
  let hurried = false, now; const hurry = new Promise((ok) => { now = () => { hurried = true; ok(); }; }); if (!ahead) now();
  // false: nobody waits for this page any more, so it is not read out
  const pause = async () => { if (!hurried) await Promise.race([hurry, calm(() => hurried || !ahead())]); return hurried || ahead(); };
  const job = loadStory(item, pause).then((art) => { if (!art.full) { if (tried.size > 200) tried.clear(); tried.add(item.id); } return art; }).finally(() => storyJobs.delete(item.id));
  storyJobs.set(item.id, { job, now });
  return job;
}
async function loadStory(item, pause) {
  const key = 'news:' + item.id, short = { blocks: item.summary ? [{ tag: 'p', t: item.summary }] : [], text: item.summary || item.title, full: false };
  const cached = await ctx?.S?.getFile?.(key).catch(() => null);
  if (cached && Array.isArray(cached.blocks) && cached.text) return keepReady(item.id, cached);
  const headlineOnly = /^https:\/\/news\.google\.com\//.test(item.link); // Google's link is a redirect page, not the article
  if (headlineOnly || navigator.onLine === false) return short;
  try {
    const html = await webFetch(item.link);
    if (!await pause()) return short; // reading a page takes the screen for a moment: never while the reader is scrolling
    const parsed = extractBlocksFromHtml(html, item.summary);
    if (parsed.full) { keepReady(item.id, parsed); await ctx?.S?.putFile?.(key, parsed).catch(() => {}); }
    return parsed;
  } catch {
    return short;
  }
}

// While the headlines are on screen, their stories and the other topics are fetched quietly, so that a tap opens at once.
let lastTouch = 0, aheadRun = 0;
for (const t of ['pointerdown', 'pointermove', 'touchmove', 'wheel', 'scroll', 'keydown']) addEventListener(t, () => { lastTouch = Date.now(); }, { capture: true, passive: true });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function calm(stop) { while (Date.now() - lastTouch < 700) { if (stop?.()) return; await wait(200); } await new Promise((ok) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(ok, { timeout: 1000 }) : setTimeout(ok, 50))); }
async function loadAhead() {
  const run = ++aheadRun, net = navigator.connection, go = () => run === aheadRun && view === 'home' && ctx && host && !host.hidden && !document.hidden && navigator.onLine !== false;
  if (net?.saveData) return; // the phone was told to spare mobile data
  const today = editionDay(), list = (k) => { const ed = current(), p = k === 'finance' ? ed : ed?.tabs?.[k]; return !(p?.day >= today) ? [] : k === 'finance' ? [...ed.india, ...ed.global] : p.items; };
  const pull2 = async (items) => { const q = items.filter((x) => !ready.has(x.id) && !tried.has(x.id)), one = async () => { for (let x; go() && (x = q.shift());) { await fetchFullStory(x, go); } }; await Promise.all([one(), one()]); };
  await wait(300);
  if (go()) await pull2(list(tab));
  if (net?.type === 'cellular') return; // on mobile data only what is on screen
  for (const [k] of TABS) { if (!go()) return; if (k !== tab && !list(k).length) { await calm(); if (go()) await (k === 'finance' ? ensureEdition() : ensureTab(k, Date.now(), { quiet: true })).catch(() => {}); } }
  if (go()) await publish(current()); // the topics go to Drive once, together
  for (const [k] of TABS) if (k !== tab && go()) await pull2(list(k));
  if (go() && new Date().getHours() < 11 && list('finance').length) await briefScript(current());
}

// what goes along with a question: prices of this minute and the newest headlines about what was asked (both free), then the other stories of the day
const PRICES = [['Gold, world (US$ per ounce)', 'GC=F'], ['Silver, world (US$ per ounce)', 'SI=F'], ['Brent crude oil (US$ per barrel)', 'BZ=F'], ['Natural gas, US (US$ per mmBtu)', 'NG=F'], ['Copper, US (US$ per pound)', 'HG=F'], ['1 US dollar in rupees', 'INR=X'], ['NIFTY 50', '^NSEI'], ['Sensex', '^BSESN']];
const IDLE = new Set('a an the is are was were be been do does did have has had will would can could should may what which who whom whose when where why how i me my we you your it its this that these those there of in on at to for from by with about and or but if so than then as tell give show explain please latest current currently news today now right happening happened mean means price any some more most big'.split(' '));
const day = (ms) => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
// the eight prices are asked once a minute at most, and already while the question is being typed
let priceAt = 0, priceJob = null;
export const prices = (net = !!ctx?.lookupOn?.() && navigator.onLine !== false) => {
  if (!net) return Promise.resolve([]);
  if (priceJob && Date.now() - priceAt < 6e4) return priceJob;
  priceAt = Date.now();
  const job = priceJob = Promise.all(PRICES.map(([n, s]) => Promise.race([webFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=1d&interval=1d`), new Promise((_, no) => setTimeout(no, 1500))]).then((t) => { const m = JSON.parse(t).chart.result[0].meta; return Number.isFinite(m.regularMarketPrice) ? { s, v: m.regularMarketPrice, line: `${n}: ${m.regularMarketPrice} (${day((m.regularMarketTime || 0) * 1000)})` } : null; }).catch(() => null)));
  job.then((r) => { if (priceJob === job && r.every((x) => !x)) priceJob = null; }); // none came: the next question asks again
  return job;
};
export async function liveFor(q, skip = '') {
  const net = !!ctx?.lookupOn?.() && navigator.onLine !== false, soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 1600, null))]).catch(() => null);
  const words = q.replace(/[^\p{L}\p{N}&.' -]+/gu, ' ').split(/\s+/).filter((w) => w && !IDLE.has(w.toLowerCase())).slice(0, 8).join(' ');
  const [found, rates] = await Promise.all([
    net && words ? soon(webFetch(`https://news.google.com/rss/search?q=${encodeURIComponent(words + ' when:30d')}&hl=en-IN&gl=IN&ceid=IN:en`).then((x) => parseRss(x, 'Google News', 'global'))) : null,
    soon(prices(net)),
  ]);
  const got = (rates || []).filter(Boolean), of = (s) => got.find((r) => r.s === s)?.v, g = of('GC=F'), si = of('SI=F'), inr = of('INR=X');
  if (g && inr) got.push({ line: `Gold 24 carat worked out from the world price: about ₹${Math.round(g * inr / 3.11035).toLocaleString('en-IN')} per 10 g, before Indian import duty, GST and making charges` });
  if (si && inr) got.push({ line: `Silver worked out the same way: about ₹${Math.round(si * inr / 31.1035 * 1000).toLocaleString('en-IN')} per kg, before duty and GST` });
  const line = (x, dated) => `- ${x.title}${dated && x.at ? ` (${day(x.at)})` : ` (${x.source})`}`.slice(0, 170);
  const heads = [...(found || []).sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 10).map((x) => line(x, true)), ...stories(current()).filter((x) => x.title !== skip).map((x) => line(x))];
  const related = ['', '', '', '']; for (const x of heads) { const i = related.findIndex((r) => r.length + x.length < 698); if (i < 0) break; related[i] += (related[i] ? '\n' : '') + x; }
  return { about: got.length ? `Live prices:\n${got.map((r) => r.line).join('\n')}` : '', related: related.filter(Boolean) };
}

// How a story came about: headlines of the past weeks about the same thing, one or two a day, oldest first
const keyWords = (t) => { const w = t.replace(/['’]s\b/g, '').match(/[\p{L}\p{N}&][\p{L}\p{N}&.-]*[\p{L}\p{N}]/gu) || [], ok = w.filter((x) => x.length > 2 && !IDLE.has(x.toLowerCase()) && !/^\d+([.,]\d+)?$/.test(x)); const names = ok.filter((x) => /^\p{Lu}/u.test(x)); return [...new Set([...(names.length < ok.length * .8 ? names : ok.slice().sort((a, b) => b.length - a.length)), ...ok])]; }; // in a Title Written Like This every word looks like a name
export async function timeline(item) {
  const words = keyWords(item.title); let got = []; if (!words.length) return [];
  for (const n of [4, 3, 2]) { if (words.length < n && n > 2) continue; got.push(...await search(words.slice(0, n).join(' ') + ' when:30d')); if (got.length >= 12) break; }
  const own = titleWords(item.title), low = words.slice(0, 4).map((w) => w.toLowerCase()), list = [], per = {};
  const fit = (x) => low.filter((w) => x.title.toLowerCase().includes(w)).length + [...titleWords(x.title)].filter((w) => own.has(w) && !low.includes(w)).length;
  for (const x of got.map((x) => ({ x, n: fit(x) })).filter((g) => g.x.at && (!item.at || g.x.at <= item.at) && g.n >= 2).sort((a, b) => b.n - a.n).map((g) => g.x)) {
    const d = iso(new Date(x.at)); if ((per[d] || 0) >= 2 || list.some((y) => similarTitle(x.title, y.title)) || similarTitle(x.title, item.title)) continue;
    per[d] = (per[d] || 0) + 1; list.push(x); if (list.length === 12) break;
  }
  return list.sort((a, b) => a.at - b.at);
}

const aiErr = (e) => ({
  offline: 'There is no internet right now.',
  auth: 'Connect Google Drive first: it is also the key to Gemini.',
  limit: 'Today’s free Gemini limit is used up. It comes back tomorrow.',
  play: 'Gemini needs Google Play services on this device.',
  unavailable: 'Gemini is not available in this copy yet.',
}[e?.code] || 'Gemini is busy right now. Try again in a moment.');

async function openStory(item) {
  stopBriefAudio();
  const run = ++storyRun; aheadRun++;
  Lock.set(false); view = 'story'; curStory = item; curArticle = null; bulbOn = false; bulbBusy = false; askHistory = [];
  bulbAc?.abort(); askAc?.abort(); hideSel();

  const ed = readCache();
  if (ed) { ed.read ||= {}; ed.read[item.id] = 1; writeCache(ed); }
  recordRead(item.id);
  setRead(item.id, true);

  const bulbBtn = el('button', { type: 'button', class: 'ic bulb', 'data-free': '', 'aria-label': 'Simplify this story to the core', 'aria-pressed': 'false', title: 'Simplify to the core', onclick: () => toggleBulb() });
  bulbBtn.innerHTML = I_BULB;
  const askBtn = el('button', { type: 'button', class: 'ic', 'aria-label': 'Ask Gemini about this story', title: 'Ask Gemini', onclick: () => focusAsk() });
  askBtn.innerHTML = I_ASK;
  setHeader(item.source, [bulbBtn, askBtn, Lock.button()], goHome);
  scroller.scrollTop = 0;

  const regionLabel = regionName(item.region);
  const bodyHost = el('div', { class: 'nw-body' }, el('p', { class: 'nw-status', role: 'status' }, 'Loading story…'));
  const bulbHost = el('div', { class: 'nw-bulb-box', hidden: true });
  const learnBox = el('div', { class: 'nw-learn-box', hidden: true });
  const bulbPill = el('button', { type: 'button', class: 'nw-pill', onclick: () => toggleBulb() });
  bulbPill.innerHTML = I_BULB + '<span>Simplify to the core</span>';
  const askPill = el('button', { type: 'button', class: 'nw-pill', onclick: () => focusAsk() });
  askPill.innerHTML = I_ASK + '<span>Ask Gemini</span>';

  const hits = watchHits(item);
  const watchPills = hits.filter((w) => More.maybeCompany(w.name) && ctx?.lookupOn?.()).slice(0, 2).map((w) =>
    el('button', { type: 'button', class: 'nw-pill', onclick: () => ctx.companySheet?.(w.name) }, `★ ${w.name} price`));

  const readPill = el('button', { type: 'button', class: 'nw-pill', onclick: async () => { await setRead(item.id, !isRead(item.id)); syncReadUi(); } });
  syncReadUi = () => { readPill.textContent = isRead(item.id) ? 'Mark unread' : 'Mark read'; };
  syncReadUi();

  const lineBox = el('div', { class: 'nw-line', hidden: true }), linePill = el('button', { type: 'button', class: 'nw-pill', 'aria-expanded': 'false', onclick: () => showLine() });
  linePill.innerHTML = I_LINE + '<span>How it developed</span>';
  const showLine = async () => {
    if (!lineBox.hidden) { lineBox.hidden = true; linePill.setAttribute('aria-expanded', 'false'); return; }
    lineBox.hidden = false; linePill.setAttribute('aria-expanded', 'true'); if (lineBox._done) return;
    if (!ctx?.lookupOn?.() || navigator.onLine === false) return lineBox.replaceChildren(el('p', { class: 'nw-status', role: 'status' }, navigator.onLine === false ? 'There is no internet right now.' : 'Online lookups are off. Switch them on in the Google Drive sheet.'));
    lineBox.replaceChildren(el('p', { class: 'nw-status', role: 'status' }, 'Looking back over the past weeks…'));
    const l = await timeline(item).catch(() => null); if (run !== storyRun) return; lineBox._done = !!l;
    if (!l?.length) return lineBox.replaceChildren(el('p', { class: 'nw-status', role: 'status' }, l ? 'No earlier headlines about this were found: the story is new.' : 'The earlier headlines could not be loaded. Tap again to retry.')), l || (lineBox.addEventListener('click', () => { lineBox.hidden = true; showLine(); }, { once: true }));
    const now = { ...item, now: true }, dates = [...l, now]; let last = '';
    lineBox.replaceChildren(el('h3', {}, 'How it developed'), el('ol', { class: 'nw-tl' }, ...dates.map((x) => { const d = x.at ? new Date(x.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Now', same = d === last; last = d;
      return el('li', { class: x.now ? 'now' : '' }, el('b', {}, same ? '' : d), x.now ? el('span', {}, 'This story') : el('button', { type: 'button', onclick: () => openStory(x) }, x.title, el('small', {}, x.source))); })),
      el('button', { type: 'button', class: 'nw-chip', onclick: () => { focusAsk(true); askGemini('Tell how this story developed, step by step in the order of the dates, what changed at each step, and what to watch next. Use the dated headlines given.', l.map((x) => `- ${day(x.at)}: ${x.title} (${x.source})`)); } }, 'Tell it as one story'));
  };

  const qaThread = el('div', { class: 'nw-thread' });
  const qaStatus = el('p', { class: 'nw-status', role: 'status', hidden: true });
  const qaInput = el('input', { type: 'text', placeholder: 'Ask anything, about this story or not…', 'aria-label': 'Ask Gemini about this story', onfocus: () => { prices(); import('./ai.js').then((AI) => AI.warm?.()).catch(() => {}); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); askGemini(qaInput.value); } } });
  const qaSubmit = el('button', { type: 'button', class: 'nw-btn', onclick: () => askGemini(qaInput.value) }, 'Ask');
  const hear = async () => { const A = await import('./ask.js').catch(() => null), t = await A?.listen(ctx?.toast); if (t && curStory === item) { focusAsk(true); askGemini(t); } };
  const qaMic = typeof window.Native?.voice === 'function' ? el('button', { type: 'button', class: 'ic', 'aria-label': 'Ask by voice', title: 'Ask by voice', onclick: hear }) : null; if (qaMic) qaMic.innerHTML = I_MIC;
  if (qaMic) for (const b of [askBtn, askPill]) ctx.hold?.(b, hear); // held down: speak at once
  const qaSection = el('div', { class: 'nw-qa' },
    el('h3', {}, 'Ask Gemini anything'),
    el('p', { class: 'nw-hint' }, 'Ask about this story, other news, a company, a person, a price or anything else, or select any word above.'),
    el('div', { class: 'nw-chips' },
      el('button', { type: 'button', class: 'nw-chip', onclick: () => askGemini('What does this mean for Indian markets and everyday investors?') }, 'Impact on India'),
      el('button', { type: 'button', class: 'nw-chip', onclick: () => askGemini('Explain all securities, financial instruments, and governing bodies mentioned here in simple words.') }, 'Terms & regulators'),
      el('button', { type: 'button', class: 'nw-chip', onclick: () => askGemini('Explain this news in simple spoken Hindi (Devanagari), keeping standard English finance terms.') }, 'In Hindi')),
    el('div', { class: 'nw-form' }, qaInput, qaMic, qaSubmit),
    qaStatus,
    qaThread);

  const paintLearnLinks = (text) => {
    const matched = matchLessons(`${item.title} ${item.summary} ${text || ''}`, 3);
    learnBox.hidden = !matched.length || !ctx?.goLesson;
    if (learnBox.hidden) return;
    learnBox.replaceChildren(
      el('div', { class: 'nw-llab' }, 'Learn the concept in your Finance Course'),
      el('div', { class: 'nw-chips', style: 'margin:0' }, ...matched.map((l) =>
        el('button', { type: 'button', class: 'nw-chip', onclick: () => { close(); ctx.goLesson(l.id); } }, `${l.title} →`))));
  };
  paintLearnLinks('');

  wrap.className = 'nw nw-art enter';
  wrap.replaceChildren(
    el('div', { class: 'nw-kicker' }, `${regionLabel} · ${item.source}`),
    el('h1', {}, item.title),
    el('div', { class: 'nw-by' }, [item.source, item.at ? relTime(item.at) : ''].filter(Boolean).join(' · ')),
    el('div', { class: 'nw-actions' }, bulbPill, askPill, linePill, readPill, ...watchPills),
    lineBox,
    bodyHost,
    bulbHost,
    learnBox,
    qaSection,
    el('p', { class: 'nw-foot' }, 'For learning and awareness only, not investment advice. AI breakdowns are written by Google Gemini — verify critical figures.')
  );

  const syncBulbUi = () => {
    bulbBtn.classList.toggle('lit', bulbOn && !bulbBusy);
    bulbBtn.classList.toggle('busy', bulbBusy);
    bulbBtn.setAttribute('aria-pressed', String(bulbOn));
    bulbPill.classList.toggle('lit', bulbOn);
    bulbPill.lastElementChild.textContent = bulbBusy ? 'Simplifying…' : bulbOn ? 'Show original story' : 'Simplify to the core';
    bodyHost.hidden = bulbOn;
    bulbHost.hidden = !bulbOn;
  };

  const focusAsk = (quiet) => {
    qaSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (quiet !== true) setTimeout(() => qaInput.focus(), 200);
  };

  const ensureAiConsent = async (AI, onAllow) => {
    if (AI.hasConsent() === true) return true;
    ctx?.sheet?.('Use Google Gemini',
      el('p', {}, 'To simplify finance news and answer your questions, the text of this story is sent to Google Gemini. You are asked this only once.'),
      el('button', { class: 'btn', style: 'width:100%', onclick: () => { AI.setConsent(true); ctx.closeSheet?.(); onAllow(); } }, 'Allow'));
    return false;
  };

  const storyText = () => {
    const t = (curArticle?.text || item.summary || item.title).trim();
    return t.length >= 40 ? t : `${item.title}\n\n${item.summary || ''}`.trim();
  };

  const artReady = fetchFullStory(item).then((art) => {
    if (run !== storyRun) return art;
    curArticle = art;
    paintLearnLinks(art.text);
    const nodes = [];
    let ul = null;
    for (const b of art.blocks) {
      if (b.tag === 'li') {
        if (!ul) { ul = el('ul'); nodes.push(ul); }
        ul.append(el('li', {}, b.t));
      } else {
        ul = null;
        nodes.push(el(['h2', 'h3', 'blockquote'].includes(b.tag) ? b.tag : 'p', {}, b.t));
      }
    }
    if (!art.full) {
      nodes.push(el('p', { class: 'nw-note' }, `Showing the ${item.summary ? 'summary' : 'headline'} from ${item.source}. Tap the bulb to break it down with Gemini, or ask anything below.`));
    }
    bodyHost.replaceChildren(...nodes);
    return art;
  });

  const toggleBulb = async () => {
    if (run !== storyRun) return;
    if (bulbOn && !bulbBusy) { bulbOn = false; syncBulbUi(); scroller.scrollTop = 0; return; }
    if (bulbBusy) return;
    const AI = await import('./ai.js').catch(() => null);
    if (!AI || run !== storyRun) return;
    if (!await ensureAiConsent(AI, () => toggleBulb())) return;

    bulbBusy = true; syncBulbUi();
    if (!curArticle) {
      await Promise.race([artReady, new Promise((r) => setTimeout(r, 6000))]).catch(() => {});
      if (run !== storyRun) return;
    }

    const text = storyText();
    const bannerText = curArticle?.full
      ? 'Full breakdown · complete story in plain English, every term/instrument/body explained, and chain of impact'
      : 'Breakdown from summary · full article unavailable, every term/instrument/body explained, and chain of impact';
    const cached = await AI.getCached(ctx?.S, 'news', 'v2', item.title, text).catch(() => null);
    if (run !== storyRun) return;
    if (cached?.text) {
      bulbOn = true; bulbBusy = false; syncBulbUi();
      const out = el('div');
      const v = AI.createStreamView(out);
      v.push(cached.text); v.finish();
      bulbHost.replaceChildren(el('div', { class: 'nw-bulb-banner' }, bannerText), out);
      return;
    }

    bulbAc?.abort();
    bulbAc = new AbortController();
    const out = el('div'), viewStream = AI.createStreamView(out);
    let started = false;
    try {
      const r = await AI.streamExplain(
        { mode: 'news', title: item.title, author: item.source, chapter: regionLabel, text },
        {
          signal: bulbAc.signal,
          onDelta: (d) => {
            if (run !== storyRun) return;
            if (!started) {
              started = true;
              bulbOn = true; syncBulbUi();
              bulbHost.replaceChildren(el('div', { class: 'nw-bulb-banner' }, bannerText), out);
            }
            viewStream.push(d);
          },
        }
      );
      viewStream.finish();
      if (run !== storyRun) return;
      bulbBusy = false; bulbOn = true; syncBulbUi();
      if (r.text?.trim()) await AI.putCached(ctx?.S, 'news', 'v2', item.title, text, r.text, r.left).catch(() => {});
    } catch (e) {
      viewStream.cancel();
      if (e?.code === 'abort' || run !== storyRun) return;
      bulbBusy = false; bulbOn = false; syncBulbUi();
      if (e?.code === 'auth' && ctx?.connectSheet) ctx.connectSheet();
      else ctx?.toast?.(aiErr(e));
    }
  };

  const askGemini = async (rawQ, dated) => {
    const q = String(rawQ || '').trim();
    if (!q || curStory !== item) return;
    const AI = await import('./ai.js').catch(() => null);
    if (!AI || curStory !== item) return;
    if (!await ensureAiConsent(AI, () => askGemini(q, dated))) return;

    qaInput.value = '';
    askAc?.abort();
    const ac = askAc = new AbortController();
    qaSubmit.disabled = true;
    qaStatus.hidden = false;
    qaStatus.textContent = 'Asking Gemini…';

    const ansEl = el('div', { class: 'nw-a' });
    const turnEl = el('div', { class: 'nw-turn' }, el('div', { class: 'nw-q' }, q), ansEl);
    qaThread.append(turnEl);
    turnEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    const sv = AI.createStreamView(ansEl);
    const prev = askHistory.slice(-3).map((x) => `Reader: ${x.q}\nYou: ${x.a.slice(0, 850)}`).join('\n\n');
    try {
      let { about, related } = dated ? { about: '', related: ['', '', '', ''] } : await liveFor(q, item.title);
      if (dated) { for (const x of dated) { const i = related.findIndex((r) => r.length + x.length < 698); if (i >= 0) related[i] += (related[i] ? '\n' : '') + x; } related = related.filter(Boolean); }
      if (ac.signal.aborted) throw Object.assign(new Error('abort'), { code: 'abort' }); // another question was asked meanwhile
      if (curStory !== item) return sv.cancel();
      const r = await AI.streamExplain(
        { mode: 'newsask', title: item.title, author: item.source, chapter: regionLabel, text: storyText(), question: q, prev, about, related },
        {
          signal: ac.signal,
          onDelta: (d) => { if (curStory === item && !ac.signal.aborted) { qaStatus.hidden = true; sv.push(d); } },
        }
      );
      sv.finish();
      if (ac.signal.aborted || curStory !== item) return;
      askHistory.push({ q, a: r.text || '' });
      if (askHistory.length > 6) askHistory.shift();
      qaStatus.hidden = true; qaSubmit.disabled = false;
    } catch (e) {
      sv.cancel();
      if (ac.signal.aborted && !ansEl.textContent.trim()) turnEl.remove(); // a question that was replaced leaves no empty line behind
      if (ac.signal.aborted || e?.code === 'abort' || curStory !== item) return;
      turnEl.remove();
      qaSubmit.disabled = false;
      qaStatus.hidden = false;
      qaStatus.textContent = aiErr(e);
      if (e?.code === 'auth' && ctx?.connectSheet) ctx.connectSheet();
    }
  };

  await artReady;
}

export async function open(c) {
  ctx = c;
  ensureHost();
  applyTheme();
  scheduleNext6am();
  tab = 'finance';
  host.hidden = false;
  document.getElementById('lib').inert = true;
  await moveOldReads();
  await loadAndRenderHome();
}

/** What the front page's question box and the widgets need, without opening the news. */
export const prime = (c) => { ctx ||= c; };
export const headlines = () => { const e = current(); return [...(e?.india || []), ...(e?.global || [])]; };
/** From the notification: the briefing starts by itself. */
export async function openBrief(c) { playBrief = null; await open(c); if (host && !host.hidden && !audioRun) playBrief?.(); }
/** The day's stories, kept for reading without internet. */
export async function keepStories(items) { const q = [...items], one = async () => { for (let x; (x = q.shift());) await loadStory(x, async () => true).catch(() => {}); }; await Promise.all([one(), one(), one()]); }
export const forWidget = () => headlines().map((x) => ({ id: x.id, t: x.title.slice(0, 180), s: `${isRead(x.id) ? '✓ Read · ' : ''}${x.source}` }));
export async function openById(c, id) { await open(c); const x = stories(current()).find((s) => s.id === id) || Quiet.told().find((s) => s.id === id); if (!host || host.hidden) return true; if (x) await openStory(x); return !!x; }

export function close() {
  if (!host || host.hidden) return; Lock.set(false);
  bulbAc?.abort(); askAc?.abort(); stopBriefAudio();
  hideSel(); aheadRun++; homeRun++;
  host.hidden = true;
  view = null; curStory = null; curArticle = null; bulbOn = false; bulbBusy = false;
  document.getElementById('lib').inert = !document.getElementById('learn')?.hidden;
}

export function back() {
  if (!host || host.hidden) return false;
  if (audioRun) { stopBriefAudio(); return true; }
  if (selBar && !selBar.hidden) {
    document.getSelection()?.removeAllRanges();
    hideSel();
    return true;
  }
  if (view === 'story') { goHome(); return true; }
  close();
  return true;
}

export const active = () => !!(host && !host.hidden && view === 'story');

window.__newsBack = back;
window.__newsActive = active;
window.__newsCheck = checkMorning;
window.__newsSynced = synced;
window.__news = { quiet: stopBriefAudio, story: () => curStory?.id, scroller: () => scroller, readyCount: () => ready.size, open, close, back, active, checkMorning, ensureEdition, ensureTab, isRead, editionDay, readCache, parseRss, pickTop, pickCommodity, COMMODITIES, matchLessons, watchList, watchHits, upcomingEvents };
