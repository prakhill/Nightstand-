// Upcoming market events for an Indian finance reader. Works offline: published dates where a calendar is out (RBI, Fed, US CPI),
// a rule for every other month and year, marked `est` (expected), so the list never runs dry.
const DAY = 864e5;
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');
// Calendar days are kept as UTC midnights: no clock change can move them
const at = (y, m, d) => Date.UTC(y, m - 1, d);
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const wd = (t) => new Date(t).getUTCDay();

// Published decision days (RBI press release of 23 Mar 2026; Fed calendar as revised 12 Nov 2026; BLS schedule)
const RBI = { '2026-04': 8, '2026-06': 5, '2026-08': 5, '2026-10': 7, '2026-12': 4, '2027-02': 5 };
const FED = { 2027: ['01-27', '03-17', '04-28', '06-09', '07-28', '09-15', '11-17'] }; // Oct 2027 is a strategy meeting without a rate decision
const US_CPI = { '2027-01': 13, '2027-02': 11, '2027-03': 10, '2027-04': 13 };

// Indian market holidays: the ones on a fixed date, plus moving ones known to fall on an expiry day
const closed = (t) => [0, 6].includes(wd(t)) || ['01-26', '05-01', '08-15', '10-02', '12-25'].includes(iso(t).slice(5)) || iso(t) === '2026-11-24';
const open = (t, step = 1) => { while (closed(t)) t += step * DAY; return t; };
const weekday = (t) => { while ([0, 6].includes(wd(t))) t += DAY; return t; };
const lastDay = (y, m) => Date.UTC(y, m, 0);
const nth = (y, m, day, n) => at(y, m, 1 + (day - wd(at(y, m, 1)) + 7) % 7 + (n - 1) * 7);
const last = (y, m, day) => { const z = lastDay(y, m); return z - (wd(z) - day + 7) % 7 * DAY; };

function monthEvents(y, m) {
  const k = `${y}-${two(m)}`, out = [];
  const add = (kind, t, region, title, tag, why, est = false) => out.push({ id: `${kind}-${iso(t)}`, date: iso(t), region, title, tag, why, est });

  if (m % 2 === 0) add('rbi', RBI[k] ? at(y, m, RBI[k]) : weekday(at(y, m, 5)), 'India', 'RBI monetary policy decision', 'Interest rates',
    'The repo rate steers loan EMIs, bond prices, bank profits and the rupee.', !RBI[k]);

  const fed = 'The world’s main interest rate: it moves the dollar, gold, foreign money in Nifty and the rupee. Comes late at night in India.';
  if (FED[y]) { for (const d of FED[y]) if (+d.slice(0, 2) === m) add('fed', at(y, m, +d.slice(3)), 'Global', 'US Fed rate decision', 'Interest rates', fed); }
  else {
    const rule = { 1: () => last(y, 1, 3), 3: () => nth(y, 3, 3, 3), 5: () => nth(y, 5, 3, 1), 6: () => nth(y, 6, 3, 3), 7: () => last(y, 7, 3), 9: () => nth(y, 9, 3, 3), 11: () => nth(y, 11, 3, 1), 12: () => nth(y, 12, 3, 2) }[m];
    if (rule) add('fed', rule(), 'Global', 'US Fed rate decision', 'Interest rates', fed, true);
  }

  add('incpi', open(at(y, m, 12)), 'India', 'India retail inflation (CPI)', 'Inflation', 'High inflation makes an RBI rate cut less likely, which hurts bonds and rate-sensitive bank and auto shares.');
  add('uscpi', US_CPI[k] ? at(y, m, US_CPI[k]) : weekday(at(y, m, 13)), 'Global', 'US inflation (CPI)', 'Inflation', 'It shapes what the Fed does next, so the dollar, gold and IT shares can jump within minutes.', !US_CPI[k]);
  // Nifty contracts end on a Tuesday since September 2025 (Thursday before that); on a holiday, the trading day before
  add('expiry', open(last(y, m, y * 100 + m >= 202509 ? 2 : 4), -1), 'India', 'Nifty 50 monthly F&O expiry', 'Expiry', 'The month’s futures and options end that day, so Nifty and bank shares can swing sharply near the close.');

  if (m % 3 === 1) {
    add('results-it', weekday(at(y, m, 10)), 'India', 'Results season opens: TCS, then Infosys', 'Earnings', 'IT results show how foreign clients are spending and set the mood for Nifty and the rupee.', true);
    add('results-bank', weekday(at(y, m, 17)), 'India', 'Big results: HDFC Bank, Reliance', 'Earnings', 'The heaviest shares in Nifty: a surprise in either can move the whole index.', true);
  }
  if (m % 3 === 2) add('gdp', open(lastDay(y, m), -1), 'India', 'India quarterly GDP', 'Growth', 'Strong growth lifts shares and the rupee; weak growth raises hopes of a rate cut, which helps bonds.');
  if (m === 1) add('survey', open(at(y, 1, 31), -1), 'India', 'Economic Survey', 'Budget', 'The government’s own health report on the economy, a day or so before the Budget.', true);
  if (m === 2) add('budget', at(y, 2, 1), 'India', 'Union Budget', 'Budget', 'Taxes, spending and government borrowing: borrowing moves bond yields, spending moves infrastructure and bank shares.');
  if (m % 3 === 0) add('tax', weekday(at(y, m, 15)), 'India', 'Advance tax payment due', 'Tax', 'Companies pay tax in one go, cash leaves the banks, and short-term interest rates can rise for some days.');
  if (m === 3) add('yearend', at(y, 3, 31), 'India', 'Financial year ends', 'Tax', 'Last day for tax-saving moves; funds and banks tidy their books, so shares and bonds can move oddly.');
  return out;
}

const toDay = (d) => { // any date → its calendar day; a plain "2026-12-31" stays that day everywhere
  const s = typeof d === 'string' && d.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  if (s) return at(+s[1], +s[2], +s[3]);
  const x = new Date(d); return at(x.getFullYear(), x.getMonth() + 1, x.getDate());
};

export function formatEventDate(d) { // "Thu, Dec 31"
  const t = toDay(d), x = new Date(t);
  return Number.isFinite(t) ? `${WEEK[x.getUTCDay()]}, ${MON[x.getUTCMonth()]} ${x.getUTCDate()}` : '';
}

export function upcomingEvents(now = Date.now(), daysAhead = 14) {
  const from = toDay(now), to = from + Math.max(0, daysAhead) * DAY, a = new Date(from), out = [];
  if (!Number.isFinite(to)) return out;
  for (let i = 0; at(a.getUTCFullYear(), a.getUTCMonth() + 1 + i, 1) <= to; i++) {
    const m = new Date(at(a.getUTCFullYear(), a.getUTCMonth() + 1 + i, 1));
    for (const e of monthEvents(m.getUTCFullYear(), m.getUTCMonth() + 1)) {
      const t = toDay(e.date); if (t < from || t > to) continue;
      const n = Math.round((t - from) / DAY);
      out.push({ ...e, daysAway: n, dateLabel: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? `In ${n} days` : formatEventDate(e.date) });
    }
  }
  return out.sort((x, y) => x.daysAway - y.daysAway || x.id.localeCompare(y.id));
}
