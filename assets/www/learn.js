// Offline Course reader ("Learn": 280 lessons in 27 parts, interactive charts and payoff pictures).
// Loaded lazily when the owner opens Course from the library header. Uses a shadow root so no CSS leaks either way.
import { dropItem, items, lessonAt, live, markLesson, paintLesson, rangeOf, setItem, spotOf } from './more.js';
import * as Lock from './lock.js';

const two = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
const dayNum = (s) => { const [y, m, d] = s.split('-'); return Date.UTC(+y, +m - 1, +d) / 864e5; };
const learnDay = (plus = 0) => { const d = new Date(Date.now() - 6 * 36e5); d.setDate(d.getDate() + plus); return iso(d); };
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const THEMES = {
  paper:  ['#eceae4', '#f7f5f0', '#e3dfd5', '#1d1c1a', '#5f5b55', '#cfccc3', '#157347', '#b91c1c', '#2b5876', '#fff', '#1f66c9', '#c2570c', false],
  white:  ['#ffffff', '#f4f4f4', '#eaeaea', '#141414', '#595959', '#dcdcdc', '#157347', '#b91c1c', '#2b5876', '#fff', '#1f66c9', '#c2570c', false],
  sepia:  ['#f1e4c8', '#f8efda', '#e7d5b0', '#46351f', '#6d583d', '#d8c59f', '#156b40', '#a82020', '#7a4a1c', '#fff', '#20568a', '#a44a0c', false],
  night:  ['#1b1c1e', '#282a2d', '#32353a', '#c9c6bf', '#9b9790', '#3a3c40', '#34d399', '#f87171', '#8fb8d4', '#13202a', '#6ea8ff', '#f0924a', true],
  black:  ['#000000', '#161616', '#222222', '#b3b0a9', '#918e88', '#2c2c2c', '#34d399', '#f87171', '#8fb8d4', '#13202a', '#6ea8ff', '#f0924a', true],
  kindle: ['#dddcd6', '#e9e8e3', '#d0cfc7', '#1c1c1c', '#4a4a45', '#aeada6', '#1c1c1c', '#50504b', '#2a2a2a', '#fff', '#1c1c1c', '#5e5e59', false],
  ink:    ['#ffffff', '#ffffff', '#efefef', '#000000', '#333333', '#777777', '#000000', '#444444', '#000000', '#fff', '#000000', '#555555', false],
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
  --sans:"Learn Sans","Atkinson Hyperlegible",system-ui,sans-serif;--serif:var(--ff,"Learn Serif",Literata,Georgia,serif);
  --sp:cubic-bezier(0.2,0,0,1)}
:host([hidden]){display:none!important}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
button,input{font:inherit;color:inherit}button{background:none;border:0;padding:0;cursor:pointer}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.shell{position:absolute;inset:0;display:flex;flex-direction:column;background:var(--bg);overflow:hidden}
.top{flex:none;display:flex;align-items:center;gap:4px;min-height:52px;padding:calc(6px + var(--st,0px)) calc(8px + var(--sr,0px)) 6px calc(8px + var(--sl,0px));
  background:var(--bg);border-bottom:1px solid var(--line);z-index:2}
.top b{flex:1;font:650 17px/1.2 var(--ff,Literata,serif);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
.ic{width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:50%}
.ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ic:active{background:var(--soft)}
.scroll{flex:1;overflow-y:auto;overflow-x:clip;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
  padding:16px calc(max(16px,var(--m,20px)) + var(--sr,0px)) calc(96px + var(--sb,0px)) calc(max(16px,var(--m,20px)) + var(--sl,0px))}
.in{width:100%;max-width:740px;margin:0 auto}
.enter{animation:lnIn .2s var(--sp) both}
@keyframes lnIn{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
.slide-r{animation:lnR .22s var(--sp) both}
@keyframes lnR{from{opacity:0;transform:translate3d(18px,0,0)}to{opacity:1;transform:none}}
.slide-l{animation:lnL .22s var(--sp) both}
@keyframes lnL{from{opacity:0;transform:translate3d(-18px,0,0)}to{opacity:1;transform:none}}
:host([data-paper=ink]) *,:host([data-paper=ink]) *::before,:host([data-paper=ink]) *::after{animation:none!important;transition:none!important;box-shadow:none!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}

/* Course home */
.hero{width:100%;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 18px 16px;margin:4px 0 18px;display:block}
.hero:active{background:var(--soft)}
.hero .ey{font:600 12px/1.2 var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--acc);margin-bottom:6px}
.hero h2{font:650 24px/1.2 var(--serif);margin:0 0 8px;overflow-wrap:anywhere}
.hero p{margin:0 0 14px;color:var(--mute);font-size:15px;line-height:1.45}
.hero .cta{display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:0 18px;border-radius:21px;background:var(--acc);color:var(--on);font:600 14.5px/1 var(--sans)}
.hero .dn{margin-top:12px;font-size:13px;line-height:1.4;color:var(--mute);overflow-wrap:anywhere}
.prog-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:14px;color:var(--mute);margin-bottom:6px}
.prog-row b{color:var(--ink)}
.bar{height:5px;border-radius:3px;background:var(--line);overflow:hidden;margin-bottom:6px}
.bar i{display:block;height:100%;background:var(--acc);border-radius:3px}
.sync-note{font-size:12.5px;color:var(--mute);margin:0 0 16px;line-height:1.4}
.find{width:100%;min-height:44px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:0 14px;font-size:16px;margin:0 0 12px}
.parts{border-top:1px solid var(--line)}
.parts details{border-bottom:1px solid var(--line)}
.parts summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:13px 2px;font:600 15.5px/1.3 var(--sans)}
.parts summary::-webkit-details-marker{display:none}
.parts summary .pn{flex:1;overflow-wrap:anywhere}
.parts summary .pc{font:500 13px/1 var(--sans);color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}
.parts summary .chv{width:16px;height:16px;flex:none;color:var(--mute);transition:transform .18s var(--sp)}
.parts details[open] summary .chv{transform:rotate(90deg)}
.li{width:100%;display:flex;align-items:flex-start;gap:10px;text-align:left;padding:10px 4px 10px 2px;border-top:1px solid color-mix(in srgb,var(--line) 60%,transparent);color:var(--ink)}
.li:active{background:var(--soft)}
.li i{font:500 13px/1.45 var(--sans);font-style:normal;color:var(--mute);min-width:26px;font-variant-numeric:tabular-nums}
.li .lt{flex:1;font-size:15px;line-height:1.38;overflow-wrap:anywhere}
.li .lt small{display:block;font-size:12.5px;color:var(--mute);margin-top:2px}
.li em{font:600 11px/1 var(--sans);font-style:normal;text-transform:uppercase;letter-spacing:.04em;padding:2px 6px;border-radius:6px;background:var(--acc);color:var(--on);margin-left:6px;vertical-align:middle}
.li u{text-decoration:none;color:var(--good);font-weight:700;min-width:18px;text-align:right;line-height:1.4;opacity:0}
.li.ok u{opacity:1}
.li.td .lt{font-weight:600}
.empty{color:var(--mute);padding:20px 0;text-align:center;font-size:15px}

.sel-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(22px + var(--sb,0px));z-index:20;background:var(--card);border:1px solid var(--line);border-radius:24px;box-shadow:0 4px 18px #0004;display:flex;align-items:center;padding:4px 8px;gap:2px}
.sel-bar[hidden]{display:none!important}.sel-bar{flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 20px)}.sel-bar .d{padding:0;width:42px}.sel-bar .d i{display:block;width:24px;height:24px;margin:auto;border-radius:50%;border:1px solid #0003}
.sel-bar button{min-height:42px;padding:0 14px;font:700 14.5px/1 var(--sans);border-radius:20px;color:var(--ink)}
.sel-bar button:active{background:var(--soft)}
`;

// The lesson itself sits in the normal page (shown through a <slot>): Android cannot select words inside a shadow root
const LESSON_CSS = `
:where(.ln),:where(.ln) *{box-sizing:border-box;min-width:0}
:where(.ln) button,:where(.ln) input{font:inherit;color:inherit}:where(.ln) button{background:none;border:0;padding:0;cursor:pointer}
/* Lesson */
.ln{font:var(--fs,18px)/var(--lh,1.6) var(--ff,Literata,serif);overflow-wrap:break-word;-webkit-user-select:text;user-select:text}
.ln-meta{font:500 13px/1.4 var(--sans);color:var(--mute);margin:0 0 8px}
.ln-back{display:inline-flex;align-items:center;gap:6px;font:500 13.5px/1.3 var(--sans);color:var(--acc);margin:0 0 12px;text-align:left;text-decoration:underline;text-underline-offset:3px;min-height:36px}
.ln h1{font:650 1.65em/1.18 var(--serif);letter-spacing:-.015em;margin:4px 0 8px}
.ln-i{font-size:1.05em;color:var(--mute);margin:0 0 18px;line-height:1.48}
.ln-tick{display:inline-flex;align-items:center;gap:9px;font:600 14.5px/1 var(--sans);padding:10px 16px 10px 12px;min-height:44px;border-radius:22px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin:0 0 22px}
.ln-tick svg{width:20px;height:20px;fill:none;stroke:var(--mute);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ln-tick[aria-pressed=true]{border-color:var(--good)}
.ln-tick[aria-pressed=true] svg{stroke:var(--good)}
.ln h3{font:650 1.18em/1.3 var(--serif);margin:1.7em 0 .45em}
.ln p{margin:0 0 .85em}
.ln ul{margin:0 0 .95em;padding-left:1.3em}
.ln li{margin:0 0 .35em}
.ln-f{margin:1.1em 0 1.3em;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:14px 0 10px;font-family:var(--sans)}
.ln-f>p{font-size:1.02em;font-weight:600;line-height:1.4;margin:0 0 10px}
.ln-f dl{display:grid;grid-template-columns:minmax(100px,36%) 1fr;gap:6px 14px;margin:0;font-size:.86em;line-height:1.45}
.ln-f dt{color:var(--mute)}.ln-f dd{margin:0}.ln-f .w{grid-column:1/-1}
.ln-t{overflow-x:auto;max-width:100%;margin:.9em 0 1.2em;-webkit-overflow-scrolling:touch}
.ln-t table{width:100%;border-collapse:collapse;font:400 .84em/1.4 var(--sans);font-variant-numeric:tabular-nums}
.ln-t th,.ln-t td{text-align:left;padding:8px 12px 8px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 75%,transparent);vertical-align:top}
.ln-t th{font-weight:600;color:var(--mute)}
.ln-k{font:600 1.12em/1.42 var(--serif);margin:1.6em 0;padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.ln-q{border-bottom:1px solid color-mix(in srgb,var(--line) 75%,transparent);padding:10px 0}
.ln-q summary{cursor:pointer;font-weight:600;padding:4px 0}
.ln-q p{margin:8px 0 2px;color:var(--mute)}
.ln-pic{margin:1.2em 0 1.5em;font-family:var(--sans)}
.ln-pic svg{width:100%;height:auto;display:block;overflow:visible}
.ln-pic path.g{fill:var(--good);opacity:.14}.ln-pic path.r{fill:var(--bad);opacity:.14}
.ln-pic .gl,.ln-pic .rl{fill:none;stroke-width:2.4;stroke-linejoin:round}.ln-pic .gl{stroke:var(--good)}.ln-pic .rl{stroke:var(--bad)}
.ln-pic .z{stroke:var(--line)}.ln-pic .ln-v{stroke:var(--mute);stroke-dasharray:3 4;opacity:.65}
.ln-pic .ln-dot{fill:var(--ink);stroke:var(--bg);stroke-width:2}
.ln-pic input{width:100%;margin:10px 0 6px;accent-color:var(--ink);height:28px;cursor:pointer}
.ln-pic figcaption{font-size:14px;line-height:1.45}.ln-pic output{font-weight:600}.ln-pic .good{color:var(--good)}.ln-pic .bad{color:var(--bad)}.ln-pic .mute{color:var(--mute)}
.ln-ch-ph,ln-chart{display:block;width:100%;max-width:100%;min-height:290px;margin:20px 0 26px}
.ln-ch-ph{border-radius:10px;background:color-mix(in srgb,var(--card) 70%,transparent);border:1px solid color-mix(in srgb,var(--line) 50%,transparent);display:grid;place-items:center;color:var(--mute);font:500 13px/1 var(--sans)}
.ln-nav{display:flex;justify-content:space-between;gap:10px;margin:30px 0 0;font-family:var(--sans)}
.ln-nav button{min-height:46px;padding:0 16px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:600 14.5px/1 var(--sans)}
.ln-nav button.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ln-quiz{margin:34px 0 0;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--card);font:400 15.5px/1.5 var(--sans)}
.ln-qz-h{display:flex;justify-content:space-between;align-items:baseline;gap:6px 12px;flex-wrap:wrap;font-size:16px}
.ln-qz-s{font-size:13.5px;font-weight:600;color:var(--mute)}.ln-qz-s.ok{color:var(--good)}
.ln-quiz p.ln-qz-n{margin:6px 0 12px;font-size:14px;color:var(--mute)}.ln-quiz p.ln-qz-q{margin:0 0 12px;font-size:16.5px;font-weight:600}
.ln-qz-o{display:grid;gap:8px}
.ln-qz-o button{width:100%;min-height:44px;padding:10px 14px;text-align:left;line-height:1.35;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink)}
.ln-qz-o button.good{border:2px solid var(--good);font-weight:600}.ln-qz-o button.bad{border:2px solid var(--bad)}
.ln-qz-w:not(:empty){margin:14px 0}
.ln-qz-go{min-height:44px;padding:0 18px;border-radius:22px;background:var(--acc);color:var(--on);font-weight:600}
.ln-foot{margin:28px 0 0;font:400 12.5px/1.45 var(--sans);color:var(--mute)}
@media (max-width:520px){.ln-f dl{grid-template-columns:1fr;gap:0}.ln-f dd{margin-bottom:8px}.ln h1{font-size:1.45em}}
`;

const I_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const I_AA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 18L8 6l5.5 12M4.5 14h7M21 18v-7M21 14.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/></svg>';
const I_CHV = '<svg class="chv" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const I_CHK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="m7.8 12.2 2.9 2.9 5.5-5.8"/></svg>';

let ctx = null, host = null, shadow = null, shell = null, topTitle = null, topBack = null, scroller = null, content = null, selBar = null, explainBtn = null;
let course = null, flat = [], idMap = new Map(), partCache = new Map();
let chartsReady = null, view = null, lessonId = null, io = null, scrollT = null, openSets = new Set(), query = '', selData = null, obs = null;

/* ---------- module quizzes ---------- */
// Three real-life scenarios for every part of the course, kept under the id of the part's first lesson (ids never change).
// Each line: the question, the right answer, the wrong ones, why. The right one is moved to a fixed other place below.
const SCENARIOS = {
  ac1: [
    ['A wholesaler delivers rice worth ₹10,000 to a hotel in March. The hotel pays in April. When does it count as a sale?', ['In March, when the rice was delivered', 'In April, when the cash arrived', 'Half in each month'], 'Accounts follow the deal, not the cash (the accrual idea). Until April the ₹10,000 sits in the balance sheet as money owed by a customer.'],
    ['Cotton gets dearer every month. Two equal mills differ only in how they count stock: one uses first in, first out, the other an average price. Whose profit looks higher?', ['The first in, first out mill', 'The average price mill', 'Both show the same'], 'First in, first out charges the oldest, cheapest cotton against sales, so cost looks low and profit high. Not one rupee more has come in.'],
    ['A company reports ₹50 crore profit, but its operating cash flow is minus ₹20 crore and unpaid customer bills have doubled. What is the likely story?', ['Sales were booked, but customers have not paid yet', 'The company paid a big dividend', 'Depreciation was very high'], 'A sale on credit lifts profit at once and cash only later. Depreciation would push cash above profit, and dividends are not part of operating cash.'],
  ],
  fa1: [
    ['Your fixed deposit pays 6% a year. Prices rise 7% a year. What happens to what you can buy?', ['It shrinks by about 1% a year', 'It grows by 6% a year', 'It grows by 13% a year'], 'What counts is interest minus inflation. The number in the bank grows, yet it buys slightly less each year, and tax on the interest makes it worse.'],
    ['You put ₹5,000 a month into an index fund. The fund price falls from ₹100 to ₹80. What does the next payment do?', ['It buys 25% more units than before', 'It buys fewer units', 'It makes sure you end with a profit'], '₹5,000 buys 50 units at ₹100 and 62.5 at ₹80. That lowers your average cost, but it only pays if the market recovers later: nothing is guaranteed.'],
    ['Money grows at 12% a year. Roughly how long until it doubles?', ['About 6 years', 'About 8 years and 4 months', 'About 12 years'], 'Rule of 72: 72 ÷ 12 = 6. Without interest on interest it would take 100 ÷ 12, more than 8 years.'],
  ],
  ac18: [
    ['A retail chain rents 300 shops on long leases. Under today’s Indian rules (Ind AS 116), what shows up in its balance sheet?', ['A debt for the rent still to be paid, and a right to use the shops', 'Nothing, rent is only a yearly cost', 'The full market price of the buildings'], 'A long lease is treated like a loan. That is why debt ratios of airlines and retailers look heavier than their bank loans alone.'],
    ['A company’s return on equity jumps from 15% to 22%. Its profit margin and its sales per rupee of assets have not changed. What did?', ['It uses more borrowed money', 'It became more efficient', 'It raised its prices'], 'DuPont splits return on equity into margin × asset turnover × leverage. With the first two flat, only debt is left, and debt adds risk.'],
    ['The founders (promoters) have pledged 70% of their shares for loans. The share price falls sharply. What is the danger?', ['Lenders may sell the pledged shares and push the price down further', 'The company must pay an extra dividend', 'SEBI cancels the pledged shares'], 'Pledged shares are security. When their value falls, lenders ask for more or sell, which feeds the fall. High pledging is a classic warning sign in India.'],
  ],
  cm1: [
    ['A tea stall pays ₹12,000 rent a month. A cup sells for ₹10 and costs ₹6 to make. How many cups until it stops losing money?', ['3,000 cups', '1,200 cups', '2,000 cups'], 'Each cup leaves ₹4 to pay the rent. ₹12,000 ÷ ₹4 = 3,000 cups. Every cup after that is profit.'],
    ['A shirt costs ₹100 to make, of which ₹40 is a share of fixed factory costs. The factory has idle machines and gets a one-time offer at ₹75 a shirt. Take it?', ['Yes, each shirt adds ₹15', 'No, each shirt loses ₹25', 'It makes no difference'], 'The ₹40 is paid anyway. The order only adds ₹60 of cost and brings ₹75. This holds for spare capacity and if normal customers do not demand the same price.'],
    ['A factory makes far more than it sells, and its reported profit goes up. How can that be?', ['Part of the fixed cost is parked in the unsold stock', 'More stock means more cash', 'Buyers have already paid for it'], 'Under absorption costing each unsold piece carries some fixed cost into the balance sheet. Look for stock growing faster than sales.'],
  ],
  mi1: [
    ['Unseasonal rain ruins part of the onion crop in Nashik. What happens in the market?', ['Price goes up and less is sold', 'Price goes up and more is sold', 'Price stays, people just queue'], 'Supply has shrunk while people want onions as much as before. The price climbs until the smaller amount goes round, and food inflation follows.'],
    ['Petrol gets 10% dearer and people buy only 2% less. What happens to the money spent on petrol?', ['It rises by about 8%', 'It falls by about 2%', 'It stays the same'], '1.10 × 0.98 = 1.078. People cannot easily do without it (demand is inelastic), which is why governments like to tax fuel.'],
    ['The government caps a medicine’s price well below what the market would charge. What is the usual side effect?', ['A shortage: more people want it than makers supply', 'A pile of unsold medicine', 'Makers raise production'], 'A low cap invites buyers and discourages makers. Caps can protect patients, but supply then needs watching.'],
  ],
  1: [
    ['Say one lot is 50 units. You buy one Nifty future and it rises 100 points. What have you made before costs?', ['₹5,000', '₹100', '₹50,000'], '100 points × 50 units = ₹5,000. It works the same way downwards, whatever deposit you paid.'],
    ['You hold a future overnight and the market opens 2% against you. Your deposit is now too small. What happens?', ['You must add money, or the broker may close the trade', 'Nothing until expiry', 'The exchange lends you the difference'], 'Futures are settled in cash every evening. If the margin runs short the broker asks for more and may close your position without waiting.'],
    ['Nifty is at 24,000 and the future with a month to go is at 24,120. What does the gap mostly tell you?', ['The cost of holding money for a month', 'Traders are sure Nifty will rise 120 points', 'The future is overpriced by mistake'], 'Buying the future lets you keep your cash and earn interest, so it costs a bit more (minus dividends). The gap melts to zero by expiry.'],
  ],
  5: [
    ['You buy a call on an IT share the day before results. The share rises 2% next morning, yet your call loses value. Why?', ['The fear in the price vanished once the news was out', 'Calls lose when shares rise', 'The broker charged a penalty'], 'Before results options carry extra price for the unknown. After the news that part collapses (volatility crush), often by more than a small move earns.'],
    ['It is expiry week. You hold a Nifty call well above the market, and Nifty stands still for two days. What happens to the option?', ['It loses value quickly', 'It keeps its value', 'It gains because expiry is near'], 'The option holds only hope, and hope needs time. In the last days time value melts fastest, which is what the seller is paid for.'],
    ['You pay ₹150 for a 24,000 Nifty call. At expiry Nifty is at 24,100. How did you do, per unit?', ['You lost ₹50', 'You made ₹100', 'You lost all ₹150'], 'The call is worth 24,100 − 24,000 = ₹100, but it cost ₹150. You needed Nifty above 24,150: being right on direction is not enough.'],
  ],
  18: [
    ['You have ₹5,00,000 and want to risk 1% on a trade. The stop sits ₹20 below your buying price. How many shares?', ['250', '1,000', '25,000'], '1% is ₹5,000. ₹5,000 ÷ ₹20 = 250 shares. The stop distance decides the size, not how sure you feel. A price gap can still cost more.'],
    ['A strategy wins only 40% of its trades, but a win is three times as big as a loss. In the long run, before costs?', ['It earns about 0.6 of one loss per trade', 'It loses, because 40% is less than half', 'It breaks even'], '0.4 × 3 − 0.6 × 1 = +0.6. Win rate means little without the size of wins and losses.'],
    ['Your account falls by 50%. What gain do you need to be back where you started?', ['100%', '50%', '75%'], '₹100 becomes ₹50, and ₹50 must double. Deep losses are so hard to repair that keeping them small comes first.'],
  ],
  ma1: [
    ['The RBI surprises everyone with a higher repo rate. What happens first to bonds already in the market?', ['Their prices fall', 'Their prices rise', 'Nothing, their interest is fixed'], 'New bonds now pay more, so old ones must get cheaper to compete. Banks holding many government bonds feel it in their profits.'],
    ['Crude oil jumps from $70 to $100 a barrel and stays there. What is the usual effect on India?', ['A wider trade gap and a weaker rupee', 'A stronger rupee', 'Lower inflation'], 'India imports most of its oil and pays in dollars. More dollars are needed, the current account deficit grows and imported inflation follows.'],
    ['The Budget announces far more government borrowing than expected. What do 10-year government bond yields usually do?', ['They rise', 'They fall', 'They follow the gold price'], 'More bonds for sale means lower bond prices, and a lower price is a higher yield. Loans for companies tend to get dearer too.'],
  ],
  e1: [
    ['A share fell 15% before its price crossed below its 200-day average. Why did the signal come so late?', ['An average is made of old prices, so it must lag', 'The average was calculated wrongly', 'Averages only work for indices'], 'A long average is calm because it remembers so much, and slow for the same reason. A faster one reacts earlier but gives more false alarms.'],
    ['A share normally moves ₹40 a day (its ATR). You put a stop ₹10 away. What is likely?', ['Everyday noise will throw you out', 'The stop will never be reached', 'Your profit gets four times bigger'], 'A stop inside the normal daily wobble says nothing about being wrong. Give it more room and trade a smaller size.'],
    ['A share climbs just above ₹1,000, a level everyone watches, then slips back below. What is the fair conclusion?', ['Such levels are zones where orders gather, not walls', 'The chart is broken', 'It must now fall to zero support'], 'Many orders and stops sit at round numbers, so false breakouts are common there. A level shifts the odds a little and promises nothing.'],
  ],
  fb1: [
    ['A small company trades at a P/E of 8 while its rivals trade at 20. Its operating cash flow has been negative for three years. What now?', ['Treat it as a red flag and find out why cash is missing', 'Buy, it is clearly cheap', 'Ignore cash, P/E is enough'], 'P/E uses reported profit, and profit is partly opinion. If cash never arrives, the “E” may not be real and the share only looks cheap.'],
    ['The 10-year G-Sec yield falls from 7.2% to 6.8%. What happens to a fund full of long government bonds?', ['Its value rises', 'Its value falls', 'It pays a higher interest from now on'], 'Yield and price are a seesaw. The old bonds pay more than new ones, so buyers bid them up, the longer the bond the more.'],
    ['You value a company with a 10% discount rate and 4% growth for ever. A friend uses 6% growth. How much higher is the friend’s end value, for the same next-year cash?', ['50% higher', '2% higher', 'Exactly double'], 'It is cash ÷ (rate − growth): dividing by 4% instead of 6% gives 50% more. Two small percentages decide most of a DCF, so test them.'],
  ],
  cf1: [
    ['You can do only one: project A adds ₹2 crore of value at a 40% return, project B adds ₹9 crore at 22%. The money costs 12%. Which one?', ['B, it adds more rupees of value', 'A, its percentage is higher', 'Neither, 22% is too low'], 'A high percentage on a small sum can be worth less than a fair one on a big sum. Choose by net present value when projects exclude each other.'],
    ['A drug maker has spent ₹5 crore on research. Finishing costs ₹3 crore and brings ₹4 crore. Go on?', ['Yes, from today it earns ₹1 crore', 'No, in total it loses ₹4 crore', 'Only if the ₹5 crore can be recovered first'], 'The ₹5 crore is gone either way (a sunk cost). Only the money still to be spent and still to come counts.'],
    ['A fast-growing distributor pays suppliers in 30 days, but its customers pay after 90. What happens as sales grow?', ['It needs more and more cash to fund the gap', 'It piles up cash', 'Growth pays for itself'], 'Every extra sale must be financed for 60 days, plus the time goods lie in stock. Many profitable small firms fail exactly here.'],
  ],
  st1: [
    ['Ten people in a room earn about ₹50,000 a month. A billionaire walks in. Which number still describes the room?', ['The median (the middle one)', 'The average', 'The total'], 'One huge value drags the average far up, while the middle person stays where they were. Ask for the median in salary and wealth figures.'],
    ['A fund has beaten its index in 3 of 5 years. What does that show about skill?', ['Almost nothing, a coin could do it', 'The manager is skilled', 'The manager is unlucky'], 'A fair coin gives 3 or more heads in 5 throws half of the time. Five years are far too few to tell skill from luck.'],
    ['Over ten years Nifty and a cola brand’s sales both rose, with a correlation of 0.95. What can you say?', ['Both grew over time, one need not drive the other', 'Cola sales predict Nifty', 'Nifty makes people thirsty'], 'Any two things that trend upwards look related. Compare their yearly changes instead of their levels and the link often vanishes.'],
  ],
  f1: [
    ['A trader sells a Nifty call and put at the same strike just before the RBI decision. The RBI does what was expected and Nifty hardly moves. The seller…', ['gains, because the extra fear leaves the prices', 'loses, because nothing happened', 'is not affected'], 'Both options lose the extra price paid for the unknown. The catch: a surprise can cost the seller many times this gain.'],
    ['Nifty puts 10% below the market carry a higher implied volatility than calls 10% above. Why?', ['Many want crash insurance, and falls are faster than rises', 'Puts always cost more by law', 'It is a sure sign of a crash'], 'Funds buy protection against sudden falls and sellers want to be paid for that risk. This tilt (the skew) is there on quiet days too.'],
    ['You own options and cancel their direction with futures again and again (delta hedging). What must happen for you to earn?', ['The market must move more than the option price expected', 'The market must rise', 'The market must stand still'], 'You paid for a certain amount of movement. More of it than implied earns, less loses through time decay. Direction no longer matters.'],
  ],
  g1: [
    ['Someone tests a strategy over 15 years on today’s 50 Nifty companies. Why is the result too good?', ['The list only holds the winners that survived', '15 years are too short for any test', 'Nifty shares cannot be backtested'], 'Companies that shrank or failed were thrown out of the index. In 2011 nobody could know today’s list. Use the members of each date.'],
    ['You try 500 trading rules and one shows a wonderful result. What should you think first?', ['With 500 tries, one looks great by luck alone', 'You found an edge, use it at once', 'The other 499 were coded wrongly'], 'The more you search, the prettier the best accident. Test the winner on fresh data and count all the tries.'],
    ['A strategy trades tiny companies 20 times a day and earns 0.05% a trade on paper. What does the test probably leave out?', ['The gap between buying and selling price, taxes and charges', 'The company names', 'The dividends'], 'In small shares the gap alone can be many times 0.05%, and your own order moves the price. Frequent trading needs very honest costs.'],
  ],
  h1: [
    ['Sharp falls come on 2 of 100 days. An alarm catches 80% of them, but also rings on 10% of normal days. It rings today. How likely is a sharp fall?', ['About 14%', 'About 80%', 'About 90%'], 'Of 1,000 days, 20 are falls (16 alarms) and 980 are normal (98 false alarms). 16 ÷ 114 is about 14%. Rare events make even good alarms cry wolf.'],
    ['Nifty dropped 4% today after a quiet month. What is the best guess for the next days?', ['Bigger moves than usual, in either direction', 'A quiet market again', 'A sure rebound'], 'Wild days come in groups. The size of moves is partly predictable, the direction hardly at all, so many traders cut their size.'],
    ['Two private bank shares have moved together for years. You bet that a new gap between them will close. What is the main danger?', ['Something real has changed and the gap stays', 'Shares cannot be compared', 'The gap closes too fast'], 'A merger, bad loans or a new regulator’s rule can break the leash for good. Such a trade needs a point where you admit it is broken.'],
  ],
  mj1: [
    ['Minutes before a company’s results, the gap between buying and selling price widens. Why?', ['Price makers fear that others know more than they do', 'The exchange charges more', 'There are more buyers than shares'], 'Whoever quotes a price loses to better informed traders. A wider gap is their protection, so avoid market orders at such moments.'],
    ['Buyers cannot tell good used scooters from bad ones. What happens without checks or warranties?', ['Good scooters leave the market', 'Bad scooters leave the market', 'All prices rise'], 'Buyers offer only an average price, which is too little for owners of good ones. Warranties, ratings and credit scores repair exactly this.'],
    ['Two telecom companies would both earn more with high tariffs, yet both cut prices. Why?', ['Each gains by undercutting, whatever the other does', 'They do not know their costs', 'High prices are illegal'], 'This is the prisoner’s dilemma: sensible for each, bad for both. It ends when one gives up or when the few left stop fighting.'],
  ],
  me1: [
    ['A Goa hotel’s full cost is ₹4,000 a room, of which ₹1,200 arises only when a guest stays. In the monsoon it can get ₹2,000. Open or close?', ['Open, each guest leaves ₹800 for the fixed costs', 'Close, each guest loses ₹2,000', 'Raise the price to ₹4,000'], 'In the short run anything above the extra cost helps, as rent and loans run on. Over the years the full ₹4,000 must be earned.'],
    ['An airline sells the same seat for ₹4,000 a month early and ₹14,000 the day before. Why does it work?', ['Late travellers need the seat and react less to price', 'Late seats cost more to fly', 'It is a computer error'], 'Business travellers are inelastic, holidaymakers are not. Different prices for different groups fill the plane and raise profit.'],
    ['A lender pays its staff only by the number of loans sold. What will probably follow?', ['Many loans to people who cannot repay', 'Fewer but safer loans', 'Lower interest rates'], 'Staff get the reward while the lender carries the risk (principal and agent). Better: pay part of the bonus only if the loan is repaid.'],
  ],
  mk1: [
    ['A country wants a fixed exchange rate, free flow of money across its border and its own interest rate policy. What is the problem?', ['It can only have two of the three', 'It needs more gold', 'Nothing, most countries do it'], 'If its rate is lower than abroad, money flees and breaks the fixed rate. India lives in between: a managed rupee and some limits on flows.'],
    ['The economy grows 10% a year in rupees, the state pays 7% on its debt, and apart from interest its budget is balanced. Debt compared with GDP…', ['shrinks', 'explodes', 'stays exactly the same'], 'Debt grows 7%, GDP 10%, so the ratio falls. When interest rises above growth the same budget turns dangerous.'],
    ['Inflation is below target and factories stand half empty. What does the Taylor rule tell the central bank?', ['Cut the interest rate', 'Raise the interest rate', 'Fix the exchange rate'], 'Both signs ask for cheaper money. Bond prices often rise before the decision, because markets work out the same sum.'],
  ],
  mc1: [
    ['GDP grew 9% in rupees and 6% in real terms. Roughly how fast did prices rise?', ['3%', '15%', '1.5%'], 'Growth in rupees is real growth plus price rises. Company sales follow the rupee number, living standards the real one.'],
    ['A family gets a one-time bonus of ₹60,000. Another gets ₹5,000 more salary every month for good. Who raises daily spending more?', ['The one with the higher salary', 'The one with the bonus', 'Both the same'], 'People spend by what they expect to earn for long (Friedman). That is why one-time tax gifts often end up as savings.'],
    ['A robot now does a welder’s work, and open jobs need software skills. What kind of unemployment is this?', ['Structural', 'Seasonal', 'Cyclical'], 'The skills no longer fit the jobs. Cheaper loans will not solve it, training will.'],
  ],
  in1: [
    ['An Indian IT company bills in dollars and pays salaries in rupees. The rupee weakens by 5%. What happens, if it has not hedged?', ['Its rupee profit rises', 'Its rupee profit falls', 'Nothing changes'], 'Each dollar brings more rupees while most costs stay. Importers of oil or electronics feel the opposite.'],
    ['Interest is 7% in India and 4% in the US. A dollar costs ₹85 today. What does a one-year forward dollar cost?', ['About ₹87.5', 'About ₹82.5', '₹85, like today'], '85 × 1.07 ÷ 1.04 ≈ 87.5. Otherwise anyone could borrow in one country and lend safely in the other. It is a sum, not a forecast.'],
    ['India puts a 25% duty on imported steel. Who carries most of the cost at home?', ['Companies and people who buy steel goods', 'Foreign governments', 'Indian steel makers'], 'Imports get dearer and local makers can raise prices too. Steel shares may gain while car makers and builders pay.'],
  ],
  fc1: [
    ['A bond fund has a duration of 7. Yields rise by 0.5%. What happens to its value, roughly?', ['It falls 3.5%', 'It rises 3.5%', 'It falls 0.5%'], '7 × 0.5% = 3.5%, and up in yield is down in price. A liquid fund with a duration near zero would hardly notice.'],
    ['A desk says: “Our one-day 99% VaR is ₹10 lakh.” What does it mean?', ['On about 1 day in 100 the loss is bigger than ₹10 lakh', 'The desk can never lose more than ₹10 lakh', 'The desk loses ₹10 lakh on 99 days'], 'VaR marks the edge of the bad days, not how bad they get. Expected shortfall, the average beyond the edge, tells you more.'],
    ['You own only Nifty shares and move 15% into gold, which often goes its own way. What is the main benefit?', ['The whole portfolio usually swings less', 'A higher return is certain', 'Losses become impossible'], 'What counts is how things move together. In a panic many assets fall together, so the help is real but not perfect.'],
  ],
  iv1: [
    ['Fund A returned 18% with a swing of 30%. Fund B returned 14% with 12%. Safe money pays 6%. Which one paid better for its risk?', ['B', 'A', 'Both the same'], 'Sharpe: A (18 − 6) ÷ 30 = 0.40, B (14 − 6) ÷ 12 = 0.67. A’s higher return was bought with far more shaking.'],
    ['A fund shows 12% a year, but its average investor earned only 6%. How?', ['Many bought after good years and sold after bad ones', 'The fund lied', 'Taxes took exactly half'], 'The fund’s figure ignores when money comes and goes. Your own return (XIRR) does not. Steady payments avoid most of the gap.'],
    ['Your shares are worth ₹20 lakh with a beta of 1.2. You fear a bad month but do not want to sell. How many Nifty futures do you sell for a full hedge?', ['Futures worth about ₹24 lakh', 'Futures worth about ₹20 lakh', 'Futures worth about ₹16.7 lakh'], '₹20 lakh × 1.2 = ₹24 lakh, as your shares move 1.2 times as much as Nifty. Company-specific trouble is still not covered.'],
  ],
  dl1: [
    ['A buyer pays ₹300 crore above the market price for a company. The savings from joining are worth ₹200 crore. Who gains?', ['The seller’s shareholders, the buyer’s lose ₹100 crore', 'Both sides equally', 'The buyer’s shareholders'], 'The premium handed over all the savings and more. That is why a buyer’s share price often falls on the day of the news.'],
    ['A start-up is valued at ₹40 crore before a new investor adds ₹10 crore. What share does the investor get?', ['20%', '25%', '10%'], 'After the money it is worth ₹50 crore, and 10 ÷ 50 = 20%. Mixing up “before” and “after” costs founders real ownership.'],
    ['A listed company goes through bankruptcy (IBC) and a new owner takes over. What do the old shareholders usually get?', ['Little or nothing', 'The last market price', 'Their money before the banks'], 'Shareholders stand last in the queue, after lenders, staff and suppliers. Buying such a “cheap” share is mostly a bet on nothing.'],
  ],
  bk1: [
    ['The RBI cuts the repo rate. A bank has mostly loans tied to the repo rate and mostly fixed deposits. What happens to its margin at first?', ['It shrinks', 'It grows', 'It stays the same'], 'Loan income falls almost at once, while old deposits keep their higher rate until they mature. Later deposits get cheaper and the margin recovers.'],
    ['A bank’s share of current and savings accounts (CASA) drops from 45% to 35%. What follows?', ['Its money gets more expensive', 'Its loans get safer', 'Its costs fall'], 'Those accounts pay little or no interest. Replacing them with fixed deposits squeezes the net interest margin.'],
    ['A lender gives 10-year loans and funds them with 3-month borrowings. What is the weak spot?', ['It must find new money every three months', 'It earns too much interest', 'Long loans cannot be sold'], 'If lenders hesitate even once, a healthy company can run dry. That is what hurt several Indian finance companies after IL&FS in 2018.'],
  ],
  bh1: [
    ['You bought a share at ₹500. It stands at ₹300 after poor results, and you say “I’ll sell when it is back at ₹500”. What is the better question?', ['Would I buy it today at ₹300?', 'How long did it take to fall?', 'What do others who paid ₹500 think?'], 'The share does not know what you paid. Clinging to the old price (anchoring) and dodging the pain of a loss keep people in bad shares.'],
    ['An IPO is subscribed 100 times and everyone at work has applied. What does that tell you about its value?', ['Very little, it shows excitement', 'It is worth 100 times more', 'It cannot fall below its issue price'], 'A crowd is not an analysis. Heavily wanted IPOs often jump on day one and still disappoint later: read the business and the price asked.'],
    ['Everybody knows a share is far too expensive, yet it stays so for a year. Why do clever traders not fix it?', ['Betting against it can cost too much before they are right', 'It is forbidden to have an opinion', 'They have not noticed'], 'Short selling needs borrowed shares, deposits and patience, and the price can double first. Being right too early feels like being wrong.'],
  ],
  h3: [
    ['A decision tree explains 100% of past Nifty days, but on new days it is no better than a coin. What happened?', ['It learned the past by heart', 'It needs even more branches', 'New days are always random'], 'With enough questions a tree finds a reason for every accident (overfitting). Fewer branches, many trees together and unseen data help.'],
    ['While training, a neural network’s error jumps up and down instead of falling. What is the first thing to try?', ['Smaller learning steps', 'Bigger learning steps', 'Less data'], 'Learning is walking down a hill in fog. With huge steps you leap across the valley again and again.'],
    ['A trading model was trained only on calm years. Then a crisis like March 2020 arrives. What is the sensible plan?', ['Expect it to fail, so keep size small and set a loss limit', 'Trust it, it has never lost', 'Double the size to use the chance'], 'A machine knows only what it was shown. Limits outside the model protect you on the days it has never seen.'],
  ],
};
export const QUIZ_BANK = Object.fromEntries(Object.entries(SCENARIOS).map(([mod, l]) => [mod, l.map(([q, o, why], i) => {
  const a = ([...mod].reduce((n, c) => n + c.charCodeAt(0), 0) + i * 2) % o.length, rest = o.slice(1);
  return { id: `${mod}-${i + 1}`, mod, q, options: [...rest.slice(0, a), o[0], ...rest.slice(a)], answer: a, why };
})]));
// Results live in their own list (cfg-quiz), so the course record keeps the shape older versions know
export function getQuizStats() {
  const l = live('quiz').filter(([mod, r]) => QUIZ_BANK[mod] && r.total > 0);
  return { modules: Object.keys(QUIZ_BANK).length, taken: l.length, mastered: l.filter(([, r]) => r.score >= r.total).length, score: l.reduce((n, [, r]) => n + r.score, 0), total: l.reduce((n, [, r]) => n + r.total, 0) };
}

function quizCard(mod, partName) {
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (tag === 'button') n.type = 'button'; return n; };
  const qs = QUIZ_BANK[mod], card = node('section', 'ln-quiz'), head = node('div', 'ln-qz-h'), out = node('div');
  card.dataset.mod = mod; card.setAttribute('aria-label', 'Module quiz');
  const badge = node('span', 'ln-qz-s'); head.append(node('b', '', `Module Quiz (${qs.length} scenarios)`), badge);
  card.append(head, out);
  const status = () => {
    const r = items('quiz')[mod], full = r && r.score >= r.total;
    badge.textContent = !r ? '' : full ? `✓ Passed ${r.score}/${r.total}` : `${r.score}/${r.total} right`;
    badge.classList.toggle('ok', !!full);
    return r;
  };
  const idle = () => {
    card.dataset.on = '';
    const r = status(), go = node('button', 'ln-qz-go', r ? 'Take it again' : 'Start the quiz');
    go.onclick = () => ask(0, []);
    out.replaceChildren(node('p', 'ln-qz-n', `Real situations from “${partName}”.`), go);
  };
  const ask = (i, missed) => {
    card.dataset.on = '1';
    const x = qs[i], say = node('div', 'ln-qz-w'), opts = node('div', 'ln-qz-o');
    say.setAttribute('role', 'status');
    x.options.forEach((t, k) => {
      const b = node('button', '', t);
      b.onclick = () => {
        const right = k === x.answer; if (!right) missed.push(x.id);
        [...opts.children].forEach((y, n) => { y.disabled = true; if (n === x.answer) { y.classList.add('good'); y.prepend('✓ '); } else if (n === k) { y.classList.add('bad'); y.prepend('✗ '); } });
        const next = node('button', 'ln-qz-go', i + 1 < qs.length ? 'Next scenario' : 'See your score');
        next.onclick = () => i + 1 < qs.length ? ask(i + 1, missed) : finish(missed);
        say.replaceChildren(node('b', '', right ? 'Right.' : 'Not quite.'), document.createTextNode(' ' + x.why)); say.after(next);
      };
      opts.append(b);
    });
    out.replaceChildren(node('p', 'ln-qz-n', `Scenario ${i + 1} of ${qs.length}`), node('p', 'ln-qz-q', x.q), opts, say);
    if (i) card.scrollIntoView({ block: 'nearest' });
  };
  const finish = async (missed) => {
    const score = qs.length - missed.length;
    await setItem('quiz', mod, { score, total: qs.length, missed });
    ctx.syncSoon?.();
    card.dataset.on = ''; status();
    const again = node('button', 'ln-qz-go', 'Take it again'); again.onclick = () => ask(0, []);
    out.replaceChildren(node('p', 'ln-qz-q', `${score} of ${qs.length} right`), node('p', 'ln-qz-n', missed.length ? 'What you missed will come back in Recall review.' : 'All right. Recall review will bring these back now and then.'), again);
  };
  card.sync = () => { if (!card.dataset.on) idle(); };
  idle();
  return card;
}

function ensureFonts() {
  if (document.getElementById('ln-fonts')) return;
  const st = document.createElement('style');
  st.id = 'ln-fonts';
  st.textContent = '@font-face{font-family:"Learn Sans";src:url("learn/fonts/sans.woff2") format("woff2");font-weight:400 700;font-display:swap}'
    + '@font-face{font-family:"Learn Serif";src:url("learn/fonts/serif.woff2") format("woff2");font-weight:400 600;font-display:swap}';
  st.textContent += LESSON_CSS;
  document.head.append(st);
}

function loadCharts() {
  if (window.customElements?.get('ln-chart')) return Promise.resolve();
  return chartsReady ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'learn/charts.js';
    s.onload = () => ok();
    s.onerror = () => { chartsReady = null; no(new Error('charts')); };
    document.head.append(s);
  });
}

async function loadCourse() {
  if (course) return course;
  const r = await fetch('learn/course.json');
  if (!r.ok) throw new Error('course');
  course = await r.json();
  flat = []; idMap.clear();
  course.parts.forEach((part, pi) => {
    part.l.forEach((meta) => {
      const idx = flat.length;
      const item = { id: meta[0], title: meta[1], idea: meta[2], mins: meta[3], part: part.p, file: part.f, pi, idx };
      flat.push(item);
      idMap.set(item.id, item);
    });
  });
  return course;
}

async function loadPart(file) {
  if (partCache.has(file)) return partCache.get(file);
  const r = await fetch('learn/' + file);
  if (!r.ok) throw new Error('part');
  const data = await r.json();
  partCache.set(file, data);
  return data;
}

// Single cfg-like record synced via cloud.js (o.learn)
function readState() {
  const raw = ctx.S.marks.get('cfg-learn') || {};
  const done = raw.done && typeof raw.done === 'object' ? { ...raw.done } : {};
  const ts = raw.ts && typeof raw.ts === 'object' ? { ...raw.ts } : {};
  const pos = raw.pos && typeof raw.pos === 'object' ? { ...raw.pos } : {};
  let at = raw.at && idMap.has(raw.at.id) && /^\d{4}-\d\d-\d\d$/.test(raw.at.day) ? { id: raw.at.id, day: raw.at.day } : null;
  if (!at && flat.length) at = { id: flat[0].id, day: learnDay() };
  return { done, ts, pos, at };
}

function nextTs(s, k) {
  const prev = s.ts[k] || 0;
  return Math.max(Date.now(), prev + 1);
}

async function saveState(s, sync = true) {
  let updated = 0;
  for (const v of Object.values(s.ts)) if (v > updated) updated = v;
  for (const v of Object.values(s.pos)) if (v?.[1] > updated) updated = v[1];
  const rec = { t: 'cfg', book: '-', ...(s.at ? { at: s.at } : {}), done: s.done, ts: s.ts, pos: s.pos, updated };
  await ctx.S.save0('marks', 'cfg-learn', rec, true);
  if (sync) ctx.syncSoon?.();
}

function todayIdx(s) {
  if (!flat.length) return 0;
  const base = s.at ? idMap.get(s.at.id)?.idx ?? 0 : 0;
  const diff = dayNum(learnDay()) - dayNum(s.at ? s.at.day : learnDay());
  return Math.min(flat.length - 1, Math.max(0, base + diff));
}

// What to offer now: today's lesson until it is done, then the next one not done (after today's first, then any left behind); null = all done
function offered(s) {
  if (!flat.length) return null;
  const t = todayIdx(s), left = (it) => !(it.id in s.done);
  return left(flat[t]) ? flat[t] : flat.slice(t + 1).find(left) || flat.find(left) || null;
}

function paintGo(b, it, s) {
  const o = offered(s), t = flat[todayIdx(s)];
  b.hidden = !o || o === it || t === it;
  if (b.hidden) return;
  b.textContent = `${o === t ? "Go to today's lesson" : 'Next lesson'}: ${o.title}`;
  b.onclick = () => openLesson(o.id);
}

function goOn(s, idx) {
  if (idx >= todayIdx(s) && idx + 1 < flat.length) {
    s.at = { id: flat[idx + 1].id, day: learnDay(1) };
    s.ts['@'] = nextTs(s, '@');
  }
}

function readDisplay() {
  let d = {};
  try { d = { ...ctx.getDisplay?.(), ...JSON.parse(localStorage.getItem('ns-display') || '{}') }; } catch { d = ctx.getDisplay?.() || {}; }
  return d;
}

function applyTheme() {
  if (!host) return;
  const d = readDisplay();
  const paper = THEMES[d.paper] ? d.paper : 'paper';
  const [bg, card, soft, ink, mute, line, good, bad, acc, on, ca, cb, dk] = THEMES[paper];
  host.dataset.paper = paper;
  const st = host.style;
  st.setProperty('--bg', bg); st.setProperty('--card', card); st.setProperty('--soft', soft);
  st.setProperty('--ink', ink); st.setProperty('--mute', mute); st.setProperty('--line', line);
  st.setProperty('--good', good); st.setProperty('--bad', bad); st.setProperty('--acc', acc); st.setProperty('--on', on);
  st.setProperty('--fs', (d.size || 18) + 'px'); st.setProperty('--lh', String(d.lh || 1.6));
  st.setProperty('--ff', FONTS[d.font] || FONTS.Literata); st.setProperty('--m', (d.m || 20) + 'px');
  const rs = getComputedStyle(document.documentElement);
  for (const k of ['--st', '--sr', '--sb', '--sl']) st.setProperty(k, rs.getPropertyValue(k) || '0px');
  host.querySelectorAll('ln-chart').forEach((c) => {
    if (paper === 'ink' || paper === 'kindle') { c.style.setProperty('--ca', ca); c.style.setProperty('--cb', cb); }
    else { c.style.removeProperty('--ca'); c.style.removeProperty('--cb'); }
    c.theme?.();
    if (dk) c.setAttribute('dk', ''); else c.removeAttribute('dk');
  });
}

function hideSel() {
  selData = null;
  if (selBar) selBar.hidden = true;
}

function checkSel() {
  if (view !== 'lesson' || !lessonId) return hideSel();
  const sl = document.getSelection(), text = sl && !sl.isCollapsed ? String(sl).replace(/\s+/g, ' ').trim() : '', node = sl?.anchorNode;
  if (!text || !node || node === host || !host.contains(node)) return hideSel();
  const el = node.nodeType === 1 ? node : node.parentElement;
  const block = el?.closest('p,li,dd,dt,td,th,h1,h3,summary,figcaption,.say') || content;
  const full = (block?.textContent || '').replace(/\s+/g, ' ').trim();
  const idx = full.indexOf(text);
  const meta = idMap.get(lessonId);
  selData = {
    text,
    meta: {
      title: meta?.title || '',
      author: '',
      chapter: meta?.part || '',
      about: meta?.idea || '',
      before: idx >= 0 ? full.slice(Math.max(0, idx - 700), idx).trim() : '',
      after: idx >= 0 ? full.slice(idx + text.length, idx + text.length + 500).trim() : '',
    },
  };
  explainBtn.hidden = typeof window.__explain !== 'function'; { const b = host.querySelector('.ln-body'), at = b && spotOf(b, sl.getRangeAt(0)); offBtn.hidden = !at || !lessonAt(b, lessonId, at).length; }
  selBar.hidden = false;
}

let offBtn, lockBtn;
const paint = () => paintLesson(view === 'lesson' ? host?.querySelector('.ln-body') : null, lessonId);
let tapAt = 0;
function tapMark(e) { // a tap on marked words chooses them, so they can be changed or taken off
  const b = host.querySelector('.ln-body'); if (view !== 'lesson' || !b || e.timeStamp === tapAt || !document.getSelection()?.isCollapsed || e.composedPath().some((x) => /^(BUTTON|INPUT|SUMMARY|LN-CHART|A)$/.test(x.tagName))) return; tapAt = e.timeStamp;
  const c = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (!c || !b.contains(c.startContainer)) return;
  for (const [, v] of live('lesson')) if (v.l === lessonId) { const r = rangeOf(b, v); if (r && [...r.getClientRects()].some((q) => e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom)) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(r); return checkSel(); } }
}
function clearCharts() {
  if (io) { io.disconnect(); io = null; }
  host?.querySelectorAll('ln-chart').forEach((c) => c.remove());
}

function mountChart(ph) {
  if (!ph.isConnected) return;
  const c = document.createElement('ln-chart');
  const d = readDisplay();
  const paper = THEMES[d.paper] ? d.paper : 'paper';
  if (paper === 'ink' || paper === 'kindle') {
    c.style.setProperty('--ca', THEMES[paper][10]);
    c.style.setProperty('--cb', THEMES[paper][11]);
  }
  c.setAttribute('k', ph.dataset.k || '');
  c.setAttribute('p', ph.dataset.p || '{}');
  ph.replaceWith(c);
}

async function setupCharts(container) {
  const nodes = [...container.querySelectorAll('ln-chart')];
  if (!nodes.length) return;
  const phs = nodes.map((el) => {
    const ph = document.createElement('div');
    ph.className = 'ln-ch-ph';
    ph.dataset.k = el.getAttribute('k') || '';
    ph.dataset.p = el.getAttribute('p') || '{}';
    ph.textContent = 'Chart';
    el.replaceWith(ph);
    return ph;
  });
  try { await loadCharts(); } catch { phs.forEach((p) => { p.textContent = 'Chart unavailable'; }); return; }
  if (view !== 'lesson' || !container.isConnected) return;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((ents) => {
      for (const e of ents) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        mountChart(e.target);
      }
    }, { root: scroller, rootMargin: '400px 0px' });
    phs.forEach((ph) => io.observe(ph));
  } else {
    phs.forEach(mountChart);
  }
}

function bindPayoffPictures(container) {
  container.querySelectorAll('.ln-pic input').forEach((r) => {
    r.addEventListener('input', function () {
      const b = this.closest('.ln-pic');
      const d = JSON.parse(b.dataset.p);
      const x = +this.value;
      let t = 0;
      d.l.forEach((g) => { t += g[3] * ((g[0] === 'F' ? x : Math.max(0, g[0] === 'C' ? x - g[1] : g[1] - x)) - g[2]); });
      t = Math.round(t * d.q);
      const fmt = (v) => Math.abs(v).toLocaleString('en-IN');
      const m = b.querySelector('.ln-dot'), l = b.querySelector('.ln-v');
      const X = (x - d.a) / (d.b - d.a) * 600, Y = 110 - t / d.m * 92;
      m.setAttribute('cx', X); m.setAttribute('cy', Y); l.setAttribute('x1', X); l.setAttribute('x2', X);
      const o = b.querySelector('output');
      o.className = t > 0 ? 'good' : t < 0 ? 'bad' : '';
      o.textContent = t === 0 ? 'exactly even' : (t > 0 ? 'you make ₹' : 'you lose ₹') + fmt(t);
      b.querySelector('.ln-x').textContent = fmt(x);
    });
  });
}

function saveScrollNow(id, sync = false) {
  if (!id || view !== 'lesson' || !scroller) return;
  const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  if (max < 40) return;
  const f = Math.round(Math.max(0, Math.min(1, scroller.scrollTop / max)) * 1000) / 1000;
  const s = readState();
  const prev = s.pos[id];
  if (prev && Math.abs(prev[0] - f) < 0.01) return;
  const at = Math.max(Date.now(), (prev?.[1] || 0) + 1);
  s.pos[id] = [f, at];
  saveState(s, sync);
}

function anim(cls) {
  if (!content) return;
  content.classList.remove('enter', 'slide-r', 'slide-l');
  void content.offsetWidth;
  if (cls) content.classList.add(cls);
}

function ensureHost() {
  if (host) return;
  ensureFonts();
  host = document.getElementById('learn');
  shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = CSS + Lock.CSS;
  shell = document.createElement('div');
  shell.className = 'shell';
  const top = document.createElement('header');
  top.className = 'top';
  topBack = document.createElement('button');
  topBack.className = 'ic'; topBack.setAttribute('aria-label', 'Back'); topBack.innerHTML = I_BACK;
  topBack.onclick = () => back();
  topTitle = document.createElement('b'); topTitle.textContent = 'Course';
  const aa = document.createElement('button');
  aa.className = 'ic'; aa.setAttribute('aria-label', 'Display settings'); aa.innerHTML = I_AA;
  aa.onclick = () => ctx.aaSheet?.();
  lockBtn = Lock.button(); lockBtn.hidden = true;
  top.append(topBack, topTitle, lockBtn, aa);

  scroller = document.createElement('div');
  scroller.className = 'scroll';
  content = document.createElement('div');
  content.className = 'in';
  scroller.append(content);
  scroller.addEventListener('scroll', () => {
    hideSel();
    if (view !== 'lesson' || !lessonId) return;
    clearTimeout(scrollT);
    const id = lessonId;
    scrollT = setTimeout(() => saveScrollNow(id, false), 600);
  }, { passive: true });

  selBar = document.createElement('div');
  selBar.className = 'sel-bar'; selBar.hidden = true;
  const press = (e) => e.preventDefault();
  explainBtn = document.createElement('button');
  explainBtn.textContent = 'Explain'; explainBtn.dataset.free = '';
  explainBtn.onpointerdown = press; explainBtn.onmousedown = press;
  explainBtn.onclick = () => {
    const d = selData;
    document.getSelection()?.removeAllRanges();
    hideSel();
    if (d && typeof window.__explain === 'function') window.__explain(d.text, d.meta);
  };
  const copyBtn = document.createElement('button');
  copyBtn.textContent = 'Copy';
  copyBtn.onpointerdown = press; copyBtn.onmousedown = press;
  copyBtn.onclick = () => {
    const d = selData;
    document.getSelection()?.removeAllRanges();
    hideSel();
    if (d) ctx.copy?.(d.text);
  };
  const spot = () => { const s = document.getSelection(), b = host.querySelector('.ln-body'); return b && s?.rangeCount && !s.isCollapsed ? spotOf(b, s.getRangeAt(0)) : null; };
  const add = (c, u) => { const at = spot(); if (!at) return ctx.toast?.('Choose words inside the lesson'); markLesson(host.querySelector('.ln-body'), lessonId, idMap.get(lessonId)?.title || '', at, c, u); document.getSelection()?.removeAllRanges(); hideSel(); paint(); };
  const tool = (label, html, f, cls = '') => { const b = document.createElement('button'); b.className = cls; b.setAttribute('aria-label', label); b.innerHTML = html; b.onpointerdown = press; b.onmousedown = press; b.onclick = f; return b; };
  offBtn = tool('Remove the mark', 'Remove', () => { const at = spot(), b = host.querySelector('.ln-body'); if (at) for (const [k] of lessonAt(b, lessonId, at)) dropItem('lesson', k); document.getSelection()?.removeAllRanges(); hideSel(); paint(); });
  selBar.append(explainBtn, copyBtn, ...[['y', 'yellow', '#f0c41b'], ['b', 'blue', '#5a9be0'], ['g', 'green', '#5fb870'], ['r', 'red', '#e0604f']].map(([c, l, x]) => tool('Highlight ' + l, `<i style="background:${x}"></i>`, () => add(c), 'd')), tool('Underline', '<span style="text-decoration:underline 3px #d1382c;text-underline-offset:4px">U</span>', () => add('r', 1)), offBtn);
  content.addEventListener('click', (e) => tapMark(e)); host.addEventListener('click', (e) => tapMark(e));

  shell.append(top, scroller, selBar);
  shadow.append(style, shell);

  document.addEventListener('selectionchange', () => { if (!host.hidden && view === 'lesson') checkSel(); });
  // press and hold picks a word: Android does not always do it by itself (the reader does the same)
  let hold = null;
  const pick = (x, y) => {
    if (host.hidden || view !== 'lesson' || String(document.getSelection() || '').trim()) return;
    const c = document.caretRangeFromPoint?.(x, y), n = c?.startContainer, s = document.getSelection(); if (n?.nodeType !== 3 || !host.contains(n)) return;
    s.collapse(n, c.startOffset); s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); checkSel();
  };
  const letGo = () => { clearTimeout(hold?.t); hold = null; };
  host.addEventListener('pointerdown', (e) => { letGo(); if (!e.isPrimary || e.pointerType === 'mouse' || e.target.closest?.('button,input,summary,ln-chart,svg')) return; const { clientX: x, clientY: y } = e; hold = { x, y, t: setTimeout(() => pick(x, y), 640) }; });
  host.addEventListener('pointermove', (e) => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) letGo(); });
  host.addEventListener('pointerup', letGo); host.addEventListener('contextmenu', () => { const at = hold; if (at) setTimeout(() => pick(at.x, at.y), 80); });
  scroller.addEventListener('scroll', letGo, { passive: true });
  obs = new MutationObserver(() => { if (!host.hidden) applyTheme(); });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-paper'] });
  document.getElementById('sheet')?.addEventListener('click', () => { if (!host.hidden) setTimeout(applyTheme, 0); });
}

function renderList(listEl, s, tIdx) {
  const q = query.trim().toLowerCase();
  const todayId = flat[tIdx]?.id;
  if (q) {
    const hits = flat.filter((it) => it.title.toLowerCase().includes(q) || it.idea.toLowerCase().includes(q) || it.part.toLowerCase().includes(q));
    if (!hits.length) {
      listEl.innerHTML = '<p class="empty">No lessons match that search.</p>';
      return;
    }
    listEl.replaceChildren(...hits.map((it) => makeRow(it, s, todayId, true)));
    return;
  }
  const nodes = course.parts.map((part, pi) => {
    const d = document.createElement('details');
    d.dataset.p = String(pi);
    const hasToday = part.l.some((m) => m[0] === todayId);
    d.open = openSets.size ? openSets.has(pi) : hasToday;
    d.ontoggle = () => { if (d.open) openSets.add(pi); else openSets.delete(pi); };
    const sum = document.createElement('summary');
    const doneCount = part.l.filter((m) => m[0] in s.done).length;
    sum.innerHTML = `<span class="pn">${esc(part.p)}</span><span class="pc">${doneCount} of ${part.l.length}</span>${I_CHV}`;
    d.append(sum);
    for (const meta of part.l) d.append(makeRow(idMap.get(meta[0]), s, todayId, false));
    return d;
  });
  listEl.replaceChildren(...nodes);
}

function makeRow(it, s, todayId, showPart) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'li' + (it.id in s.done ? ' ok' : '') + (it.id === todayId ? ' td' : '');
  b.dataset.id = it.id;
  b.onclick = () => openLesson(it.id);
  const sub = showPart ? `<small>${esc(it.part)} · ~${it.mins} min</small>` : '';
  const td = it.id === todayId ? '<em>today</em>' : '';
  b.innerHTML = `<i>${it.idx + 1}</i><span class="lt">${esc(it.title)}${td}${sub}</span><u aria-label="${it.id in s.done ? 'done' : ''}">✓</u>`;
  return b;
}

function openHome(dir = 'enter') {
  clearTimeout(scrollT);
  if (view === 'lesson' && lessonId) saveScrollNow(lessonId, true);
  hideSel();
  clearCharts();
  view = 'home'; Lock.set(false); lockBtn.hidden = true;
  lessonId = null;
  topTitle.textContent = 'Course';
  topBack.setAttribute('aria-label', 'Library');
  const s = readState();
  const tIdx = todayIdx(s);
  const it = offered(s), isToday = it === flat[tIdx];
  const doneCount = flat.filter((it) => it.id in s.done).length;
  const pct = flat.length ? Math.round(doneCount / flat.length * 100) : 0;
  const connected = ctx.File?.cloud?.connected?.() || false;

  const hero = document.createElement('button');
  hero.type = 'button';
  hero.className = 'hero';
  hero.onclick = () => openLesson((it || flat[0]).id);
  const savedPos = it && s.pos[it.id]?.[0] || 0;
  const cta = savedPos > 0.05 && savedPos < 0.95 ? 'Continue lesson' : 'Open lesson';
  hero.innerHTML = it
    ? `<div class="ey">${isToday ? "Today's lesson" : 'Next lesson'} · ${it.idx + 1} of ${flat.length}</div>`
      + `<h2>${esc(it.title)}</h2>`
      + `<p>${esc(it.idea)}</p>`
      + `<span class="cta">${cta} · ~${it.mins} min</span>`
      + (isToday ? '' : `<div class="dn">✓ Today's lesson is done: ${esc(flat[tIdx].title)}</div>`)
    : `<div class="ey">All ${flat.length} lessons done</div>`
      + '<h2>You finished the course</h2>'
      + '<p>Well done. Every lesson stays here, to read again whenever you like.</p>'
      + '<span class="cta">Start again at lesson 1</span>';

  const progRow = document.createElement('div');
  progRow.className = 'prog-row';
  progRow.innerHTML = `<span><b>${doneCount}</b> of ${flat.length} done (${pct}%)</span><span>${course.parts.length} parts</span>`;
  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('i'); fill.style.width = pct + '%'; bar.append(fill);
  const note = document.createElement('p');
  note.className = 'sync-note';
  note.textContent = (it ? 'A new lesson every morning at 6:00, and you can open any lesson at any time.' : 'You can open any lesson at any time.')
    + (connected ? ' Synced with your other devices.' : '');

  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'find';
  search.placeholder = 'Search lessons';
  search.setAttribute('aria-label', 'Search lessons');
  search.value = query;

  const listEl = document.createElement('div');
  listEl.className = 'parts';
  search.oninput = () => { query = search.value; renderList(listEl, readState(), todayIdx(readState())); };
  renderList(listEl, s, tIdx);

  host.replaceChildren(); content.replaceChildren(hero, progRow, bar, note, search, listEl);
  scroller.scrollTop = 0;
  anim(dir);
}

async function openLesson(id) {
  if (!course) { try { await loadCourse(); } catch { return; } }
  const it = idMap.get(id);
  if (!it) return openHome('slide-l');
  clearTimeout(scrollT);
  if (view === 'lesson' && lessonId && lessonId !== id) saveScrollNow(lessonId, true);
  hideSel();
  clearCharts();
  view = 'lesson'; lockBtn.hidden = !Lock.can();
  lessonId = id;
  topTitle.textContent = it.title;
  topBack.setAttribute('aria-label', 'Course');

  const wrap = document.createElement('article');
  wrap.className = 'ln';
  wrap.dataset.id = id;
  wrap.innerHTML = '<p class="ln-meta">Loading lesson…</p>';
  host.replaceChildren(wrap); content.replaceChildren(document.createElement('slot'));
  scroller.scrollTop = 0;
  anim('slide-r');

  let partData;
  try { partData = await loadPart(it.file); }
  catch { if (lessonId === id) wrap.innerHTML = '<p class="ln-meta">Could not open this lesson.</p>'; return; }
  if (view !== 'lesson' || lessonId !== id) return;

  const s = readState();
  const isDone = id in s.done;

  const topMeta = document.createElement('p');
  topMeta.className = 'ln-meta';
  topMeta.textContent = `Lesson ${it.idx + 1} of ${flat.length} · ${it.part} · about ${it.mins} min`;

  const goToday = document.createElement('button');
  goToday.type = 'button';
  goToday.className = 'ln-back';
  paintGo(goToday, it, s);

  const h1 = document.createElement('h1'); h1.textContent = it.title;
  const idea = document.createElement('p'); idea.className = 'ln-i'; idea.textContent = it.idea;

  const tick = document.createElement('button');
  tick.type = 'button';
  tick.className = 'ln-tick';
  tick.setAttribute('aria-pressed', String(isDone));
  tick.innerHTML = `${I_CHK}<span>${isDone ? 'Done, I got it' : 'Mark as done, I got it'}</span>`;
  tick.onclick = async () => {
    const cur = readState();
    cur.ts[id] = nextTs(cur, id);
    if (id in cur.done) delete cur.done[id];
    else { cur.done[id] = new Date().toISOString().slice(0, 16); goOn(cur, it.idx); }
    const nowOn = id in cur.done;
    tick.setAttribute('aria-pressed', String(nowOn));
    tick.lastElementChild.textContent = nowOn ? 'Done, I got it' : 'Mark as done, I got it';
    await saveState(cur, true);
    paintGo(goToday, it, cur);
  };

  const body = document.createElement('div');
  body.className = 'ln-body'; body.innerHTML = partData[id] || '';
  bindPayoffPictures(body);

  const nav = document.createElement('nav');
  nav.className = 'ln-nav';
  const prev = it.idx > 0 ? (() => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '← Previous';
    b.onclick = () => openLesson(flat[it.idx - 1].id);
    return b;
  })() : document.createElement('span');
  const nxt = document.createElement('button');
  nxt.type = 'button'; nxt.className = 'pri';
  if (it.idx + 1 < flat.length) {
    nxt.textContent = 'Next topic →';
    nxt.onclick = async () => {
      const cur = readState();
      goOn(cur, it.idx);
      await saveState(cur, true);
      openLesson(flat[it.idx + 1].id);
    };
  } else {
    nxt.textContent = 'Start again at lesson 1';
    nxt.onclick = () => openLesson(flat[0].id);
  }
  nav.append(prev, nxt);

  const mod = course.parts[it.pi].l.map((m) => m[0]).find((x) => QUIZ_BANK[x]), quiz = mod ? quizCard(mod, it.part) : null;

  const foot = document.createElement('p');
  foot.className = 'ln-foot';
  foot.textContent = 'For learning only, not advice. The numbers in the examples are made up or rounded.';

  wrap.replaceChildren(...[topMeta, goToday, h1, idea, tick, body, quiz, nav, foot].filter(Boolean));
  applyTheme();
  setupCharts(body); paint();

  const frac = s.pos[id]?.[0] || 0;
  if (frac > 0.01) {
    requestAnimationFrame(() => {
      if (lessonId !== id) return;
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      scroller.scrollTop = Math.round(max * frac);
    });
  }
}

export async function open(c) {
  ctx = c;
  ensureHost();
  applyTheme();
  host.hidden = false;
  document.getElementById('lib').inert = true;
  content.innerHTML = '<p class="empty">Loading course…</p>';
  try { await loadCourse(); }
  catch { content.innerHTML = '<p class="empty">Could not load the course.</p>'; return; }
  openHome('enter');
}

export function close() {
  if (!host || host.hidden) return; Lock.set(false);
  clearTimeout(scrollT);
  if (view === 'lesson' && lessonId) saveScrollNow(lessonId, true);
  hideSel();
  clearCharts();
  host.hidden = true;
  view = null;
  lessonId = null;
  document.getElementById('lib').inert = false;
}

export function back() {
  if (!host || host.hidden) return false;
  if (selBar && !selBar.hidden) {
    document.getSelection()?.removeAllRanges();
    hideSel();
    return true;
  }
  if (view === 'lesson') { openHome('slide-l'); return true; }
  close();
  return true;
}

export function active() {
  return !!(host && !host.hidden && view === 'lesson');
}

export function refresh() {
  if (!host || host.hidden || !course) return;
  if (view === 'home') { if (!query && scroller.scrollTop < 40) openHome(''); }
  else if (view === 'lesson' && lessonId) {
    paint(); const it = idMap.get(lessonId), s = readState();
    const tick = host.querySelector('.ln-tick');
    if (tick && it) {
      const on = lessonId in s.done;
      tick.setAttribute('aria-pressed', String(on));
      tick.lastElementChild.textContent = on ? 'Done, I got it' : 'Mark as done, I got it';
    }
    const backBtn = host.querySelector('.ln-back');
    if (backBtn && it) paintGo(backBtn, it, s);
    host.querySelector('.ln-quiz')?.sync();
  }
}

window.__learnBack = back;
window.__learnActive = active;
window.__learnRefresh = refresh;
window.__learn = {
  scroller: () => scroller, open, close, back, active, refresh, openLesson, openHome, QUIZ_BANK, getQuizStats,
  ids: () => flat.map((x) => x.id),
  today: () => flat[todayIdx(readState())]?.id,
  state: () => readState(),
  shadow: () => ({ querySelector: (q) => shadow.querySelector(q) || host.querySelector(q), querySelectorAll: (q) => [...shadow.querySelectorAll(q), ...host.querySelectorAll(q)], getSelection: () => document.getSelection(), contains: (n) => shadow.contains(n) || host.contains(n) }),
  mountChartsNow: async () => {
    await loadCharts();
    if (io) { io.disconnect(); io = null; }
    host?.querySelectorAll('.ln-ch-ph').forEach(mountChart);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  },
};
