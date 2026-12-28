// Finance lens: money words in the text get a quiet dotted line, and a tap says what they mean. All offline.
import { TERMS, term } from './finance.js';

// name | other ways it is written | meaning. A "~" before the name: an everyday word too, so it only counts where other finance words stand
const WORDS = `Nifty|Nifty 50,Nifty50|The main index of the National Stock Exchange: 50 large Indian companies in one number.
Bank Nifty|Nifty Bank|The index of the large banks listed on the National Stock Exchange.
Sensex||The main index of the BSE: 30 large Indian companies in one number.
NSE|National Stock Exchange|National Stock Exchange of India: the country's largest stock exchange by trading.
BSE|Bombay Stock Exchange|Formerly the Bombay Stock Exchange: Asia's oldest stock exchange, home of the Sensex.
IRDAI||Insurance Regulatory and Development Authority of India: the regulator of insurers.
PFRDA||Pension Fund Regulatory and Development Authority: the regulator of pensions in India.
NCLT||National Company Law Tribunal: the court for company disputes and insolvency in India.
MPC|Monetary Policy Committee|Monetary Policy Committee: the six people who set India's repo rate.
Repo rate|repo rates,policy rate|The rate at which the RBI lends to banks for a short time. When it rises, loans tend to cost more.
Reverse repo|reverse repo rate|The rate the RBI pays banks for money they park with it.
G-Sec|G-Secs,GSec,GSecs,government security,government securities|A bond issued by the government: the safest borrower in its own currency.
Treasury bill|Treasury bills,T-bill,T-bills|A government loan of up to one year, sold below its face value.
Treasury|Treasuries,US Treasury|The government's finance department. "Treasuries" are the bonds it sells.
Sovereign bond|Sovereign bonds,government bond,government bonds|A loan to a national government that pays interest and is repaid on a set date.
Corporate bond|Corporate bonds|A loan to a company that investors can buy and sell. It pays more than a government bond, as the company may fail.
Fed|Federal Reserve|The Federal Reserve: the central bank of the United States.
FOMC|Federal Open Market Committee|Federal Open Market Committee: the group in the US central bank that sets interest rates.
ECB|European Central Bank|European Central Bank: sets interest rates for the countries that use the euro.
CPI|consumer price index|Consumer price index: how fast the prices households pay are rising.
WPI|wholesale price index|Wholesale price index: how fast prices between businesses are rising.
GDP|gross domestic product|Gross domestic product: the value of everything a country produces in a period.
Fiscal deficit|fiscal deficits|How much more a government spends than it takes in, before borrowing.
Current account deficit||A country pays more abroad for goods, services and income than it receives.
Inflation||A general rise in prices: the same money buys less.
FPI|FPIs,foreign portfolio investor,foreign portfolio investors|Foreign portfolio investor: buys a country's shares and bonds from abroad.
FDI|foreign direct investment|Foreign direct investment: money from abroad put into owning or building a business.
ETF|ETFs,exchange-traded fund,exchange-traded funds,exchange traded fund|Exchange-traded fund: a basket of investments that is bought and sold like one share.
Mutual fund|mutual funds|Many people's money, invested together by a manager.
REIT|REITs|Real estate investment trust: owns buildings and passes most of the rent to its investors.
P/E|P/E ratio,price-to-earnings,price to earnings|Share price divided by earnings per share: how many rupees are paid for one rupee of yearly profit.
P/B|P/B ratio,price-to-book,price to book|Share price divided by book value per share.
EV/EBITDA||Enterprise value divided by EBITDA: the price of the whole business against its rough operating profit.
Enterprise value||The price of the whole business: market value of the shares plus debt, less cash.
Market capitalisation|market capitalization,market cap|Share price times the number of shares: what all the shares together cost.
Book value||What the owners would have if everything were sold and repaid at the values in the accounts.
Intrinsic value||What something is worth by its own future cash, whatever the market price says. In options: what it would pay if used now.
Margin of safety||Buying well below what you think something is worth, to leave room for being wrong.
Dividend yield|dividend yields|The yearly dividend as a share of the share price.
Free cash flow|free cash flows|Cash from running the business that is left after spending on lasting assets.
Cash flow statement|statement of cash flows|Shows the cash that came in and went out, and why.
Cash flow|cash flows|Money that actually comes in and goes out, unlike profit, which is worked out by rules.
Working capital||Short-term assets less short-term debts: the money tied up in day-to-day business.
Capital expenditure|capital expenditures|Money spent on lasting assets such as plants and machines.
Balance sheet|balance sheets|What a business owns and owes on one day.
Income statement|income statements,profit and loss account,profit and loss statement|Sales, costs and profit over a period.
Operating leverage||With high fixed costs, a small change in sales makes a large change in profit.
Goodwill||What a buyer paid for a business above the value of its separate parts.
Depreciation||Spreading the cost of a lasting asset over the years it is used.
Amortisation|amortization|Spreading the cost of an asset without a body, such as a patent, over its life. Also: repaying a loan bit by bit.
Cost of capital||What lenders and owners expect to earn for the money they put in.
Solvency||Being able to repay all debts in the long run.
~Liquidity||How easily something turns into cash, or how easily a business can pay what is due soon.
~Leverage||Using borrowed money. It makes both gains and losses larger.
~Equity||The owners' share: what is left after all debts. Also a word for shares.
~Yield|yields|The yearly income from an investment as a share of its price. When a bond's price falls, its yield rises.
Yield curve||A line of bond yields from short to long loans. When short ones pay more, many fear a slowdown.
~Spread|spreads|The gap between two prices or rates, such as buying and selling, or a risky and a safe bond.
~Margin|margins|Profit as a share of sales. In trading: the deposit needed to hold a position.
~Duration||How strongly a bond's price moves when interest rates change, measured in years.
Hedging|hedge,hedges,hedged|Taking a second position that gains when the first one loses, to limit the damage.
Derivative|derivatives|A contract whose value depends on something else, such as a share, an index or gold.
Futures contract|futures contracts|A promise to buy or sell at a fixed price on a set date.
Call option|call options|The right, without the duty, to buy at a fixed price until a set date.
Put option|put options|The right, without the duty, to sell at a fixed price until a set date.
Strike price|strike prices|The fixed price at which an option lets you buy or sell.
Straddle|straddles|A call and a put at the same strike price: buying both gains from a big move either way.
Strangle|strangles|A call and a put at different strike prices: cheaper than a straddle, but it needs a bigger move.
Implied volatility||How much movement the option prices expect from now on.
Volatility||How strongly a price swings up and down.
~Delta||How much an option's price changes when the price under it moves by one.
~Gamma||How fast an option's delta changes as the price under it moves.
~Theta||How much value an option loses with each day that passes.
~Vega||How much an option's price changes when expected volatility moves by one point.
Open interest||The number of futures or option contracts that are still open.
VIX|India VIX|A measure of how much movement the market expects over the next 30 days.
Short selling|short-selling|Selling borrowed shares, hoping to buy them back cheaper.
Arbitrage||Buying and selling the same thing in two places to earn the difference in price.
Credit rating|credit ratings|An agency's view of how likely a borrower is to repay.
Basis point|basis points|One hundredth of a percent. 100 basis points = 1%.
Return on equity||Profit after tax as a share of the owners' money.
Return on capital employed||Operating profit as a share of equity plus debt.
Discounted cash flow||Valuing something by its future cash in today's money.
Net present value||Future cash flows in today's money, less the cost.
Net asset value||A fund's assets less its liabilities, per unit.
Non-performing asset|non-performing assets,non-performing loan,non-performing loans|A loan on which payment is more than 90 days overdue.
Net interest margin||Interest earned less interest paid, as a share of earning assets.
Capital adequacy|capital adequacy ratio|How much capital a bank holds against its risks.
Statutory liquidity ratio||The share of deposits banks must hold in safe assets such as government bonds.
Cash reserve ratio||The share of deposits banks must keep as cash with the RBI.
Reserve Bank of India|Reserve Bank|India's central bank, the RBI: it issues the rupee, sets the repo rate and watches over banks.
Initial public offering||A company's first sale of shares to the public.`;

const MEAN = new Map(), FORM = new Map(), SOFT = new Set(), low = (s) => s.toLowerCase().replace(/[\s\u00a0]+/g, ' ');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/ /g, '[\\s\\u00a0]+');
// Short names written in capitals only count in capitals: "MAT" is a tax, "mat" is not; "Fed" is a bank, "fed" is not
const strict = (w) => /^[\p{Lu}/&]+$/u.test(w.replace(/s$/, '')) || /^(Fed|Treasury|Treasuries)$/.test(w);
const add = (form, name) => { const k = strict(form) ? form : low(form); if (!FORM.has(k)) FORM.set(k, name); };
for (const l of WORDS.split('\n')) {
  let [name, also, mean] = l.split('|'); if (name[0] === '~') SOFT.add(name = name.slice(1));
  MEAN.set(name, mean); for (const f of [name, ...also.split(',').filter(Boolean)]) add(f, name);
}
const ODD = { YOY: ['YoY'], QOQ: ['QoQ'], BPS: ['bps'], CAPEX: ['Capex', 'capex'], OPEX: ['Opex', 'opex'], SGA: ['SG&A'] };
for (const [k, mean] of Object.entries(TERMS)) { if (!MEAN.has(k)) MEAN.set(k, mean); for (const f of [k, k + 's', ...(ODD[k] || [])]) FORM.has(f) || FORM.set(f, k); }
// one search for all of them, the longest first, so "free cash flow" is not taken for "cash flow"
const RE = (() => {
  const alt = (l) => l.sort((a, b) => b.length - a.length).map(esc).join('|'), all = [...FORM.keys()], exact = (f) => strict(f) || Object.values(ODD).flat().includes(f);
  const edge = (s, flags) => new RegExp(`(?<![\\p{L}\\p{N}&/-])(?:${s})(?![\\p{L}\\p{N}&/])`, flags);
  return [edge(alt(all.filter(exact)), 'gu'), edge(alt(all.filter((f) => !exact(f))), 'giu')];
})();
const nameOf = (t) => FORM.get(t) || FORM.get(low(t));

// The words of one stretch of text: [{ a, b, name }], none over another
export function findTerms(text) {
  const out = []; if (!/\p{Ll}/u.test(text)) return out; // all in capitals: nothing to tell a short name by
  for (const re of RE) for (const m of text.matchAll(re)) { const name = nameOf(m[0]); if (name) out.push({ a: m.index, b: m.index + m[0].length, name }); }
  out.sort((x, y) => x.a - y.a || y.b - x.b); let end = 0;
  return out.filter((m) => m.a >= end && ((end = m.b), true));
}
export function meaningOf(name) { const n = nameOf(name) || name; return MEAN.get(n) || term(name) || ''; }

let on = false; try { on = localStorage.getItem('ns-lens') === '1'; } catch { /* off */ }
export const isLensOn = () => on;
export function setLensOn(v) { on = !!v; try { localStorage.setItem('ns-lens', on ? '1' : '0'); } catch { /* only for now */ } return on; }

function css() {
  if (document.getElementById('ns-lens-css')) return;
  const s = document.createElement('style'); s.id = 'ns-lens-css';
  s.textContent = `.ns-lens-term{text-decoration:underline dotted color-mix(in srgb,var(--acc) 62%,transparent) 1.5px;text-underline-offset:.24em;text-decoration-skip-ink:none;cursor:pointer}
:is([data-paper=ink],[data-paper=kindle]) .ns-lens-term{text-decoration-color:var(--ink)}
.ns-lens-ask{margin:8px 0 2px;min-height:44px}`;
  document.head.append(s);
}

const MOST = 35, SKIP = 'mark,button,a,h1,figure,.tl,.fn,.ns-lens-term';
const choosing = (flow) => { const s = getSelection(); return !!s && !s.isCollapsed && flow.contains(s.anchorNode); };
let tapped = null;

// Call it after the page's marks are painted; calling it again only fills in what is missing. Returns how many words are marked.
export function applyLens(flowEl, { onTapTerm } = {}) {
  if (!flowEl) return 0; tapped = onTapTerm || null;
  if (!on) { clearLens(flowEl); return 0; }
  const had = flowEl.querySelectorAll('.ns-lens-term').length;
  if (choosing(flowEl) || had >= MOST) return had; // words being chosen are never moved about
  css();
  const hits = [], sure = new Set(), known = new Set([...flowEl.querySelectorAll('.ns-lens-term')].map((e) => e.dataset.term));
  for (const block of flowEl.children) {
    if (block.matches(SKIP)) continue;
    const nodes = [], w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); let text = '', n;
    while ((n = w.nextNode())) { nodes.push([text.length, n]); text += n.data; }
    const used = new Set([...block.querySelectorAll('.ns-lens-term')].map((e) => e.dataset.term)); let k = 0;
    for (const m of findTerms(text)) {
      if (!SOFT.has(m.name)) sure.add(m.name);
      if (used.has(m.name)) continue;
      while (k + 1 < nodes.length && nodes[k + 1][0] <= m.a) k++;
      const [at, node] = nodes[k]; if (m.b > at + node.length || node.parentElement.closest(SKIP)) continue; // one that runs over two pieces is left alone
      used.add(m.name); hits.push({ node, a: m.a - at, b: m.b - at, name: m.name });
    }
  }
  const good = hits.filter((m) => !SOFT.has(m.name) || sure.size > 1), room = MOST - had;
  let take = good;
  if (good.length > room) { // each word once first, then the rest spread evenly over the section
    const first = [], rest = []; for (const m of good) { known.has(m.name) ? rest.push(m) : first.push(m); known.add(m.name); }
    const even = (l, c) => l.length <= c ? l : Array.from({ length: c }, (_, i) => l[Math.floor(i * l.length / c)]), a = even(first, room), pick = new Set([...a, ...even(rest, room - a.length)]);
    take = good.filter((m) => pick.has(m));
  }
  for (const m of take.reverse()) { // from the back, so the places before stay right
    const mid = m.node.splitText(m.a); mid.splitText(m.b - m.a);
    const s = document.createElement('span'); s.className = 'ns-lens-term'; s.dataset.term = m.name; mid.replaceWith(s); s.append(mid);
    for (const x of [s.previousSibling, s.nextSibling]) if (x?.nodeType === 3 && !x.data) x.remove();
  }
  return had + take.length;
}

export function clearLens(flowEl) {
  if (!flowEl) return; const homes = new Set();
  for (const e of flowEl.querySelectorAll('.ns-lens-term')) { homes.add(e.parentNode); e.replaceWith(...e.childNodes); }
  for (const p of homes) p.normalize();
}

// From the page's own tap handler: true when the tap was on a marked word and is dealt with
export function handleLensTap(target, { showPopup, h, explainTerm } = {}) {
  const e = (target?.nodeType === 3 ? target.parentElement : target)?.closest?.('.ns-lens-term'); if (!e || !on || !showPopup || !h) return false;
  const name = e.dataset.term, said = e.textContent.replace(/\s+/g, ' ').trim(), mean = meaningOf(name); if (!mean) return false;
  if (tapped?.(name, e) === true) return true;
  const ask = explainTerm && h('button', { class: 'chip ns-lens-ask', type: 'button', onclick: (ev) => { const box = ev.currentTarget.closest('#def'); if (box) box.hidden = true; explainTerm(said); } }, 'Ask Gemini');
  showPopup(e.getClientRects()[0] || e.getBoundingClientRect(), h('b', {}, said), h('p', {}, mean), ...(ask ? [ask] : []));
  return true;
}
