// What happens while nobody is looking (src/.../Worker.java starts it): today's news with its spoken briefing, ready before 6, and a word about big news.
import * as News from './news.js';
import * as More from './more.js';
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept */ } };
export const setting = (k, v) => { if (v !== undefined) put('ns-tell-' + k, !!v); return get('ns-tell-' + k, true); }; // 'news' and 'morning'; both are on until switched off
const STRONG = /\b(surg|soar|jump|rall(y|ies)|spik|crash|plung|tumbl|slump|sink|sank|plummet|record|all-time|52-week|ban(s|ned)?\b|halt|default|fraud|raid|probe|penalt|fined\b|merger|acqui|takeover|buyback|bonus|dividend|results?\b|q[1-4]\b|profit|loss(es)?\b|cuts?\b|hikes?\b|raises?\b|holds?\b|tariff|sanction|strike|war\b|attack|shutdown|outage|resign|steps down|downgrad|upgrad|bankrup|insolven|emergency|warns?\b|slips?\b|gains?\b|falls?\b|fell\b|rises?\b|drops?\b|climb)/i;
const HOUR = 36e5, MAX_DAY = 4;
export const told = () => get('ns-told', []);

/** Out of many headlines about one name: the ones several papers bring at the same time. */
export function big(items, name, since) {
  const l = items.filter((x) => x.at >= since && News.watchHits(x, [{ k: name, name }]).length), groups = [];
  for (const x of l) { const g = groups.find((g) => News.similarTitle(g[0].title, x.title)); if (g) g.push(x); else groups.push([x]); }
  return groups.map((g) => ({ x: g.slice().sort((a, b) => b.at - a.at).find((x) => STRONG.test(x.title)) || g[0], n: new Set(g.map((x) => x.source)).size, strong: g.some((x) => STRONG.test(x.title)) }))
    .filter((g) => g.n >= 5 || (g.n >= 3 && g.strong)).sort((a, b) => b.n - a.n);
}
export async function alerts(c, tell, now = Date.now()) {
  const names = News.watchList().slice(0, 15), h = new Date(now).getHours(); if (!setting('news') || !names.length || !c.lookupOn() || h < 7 || h >= 22) return 0;
  const seen = get('ns-told-at', 0), since = Math.max(seen - 3 * HOUR, now - 12 * HOUR); /* a story needs a while until several papers have it */ let list = told().filter((x) => now - x.told < 3 * 864e5), sent = list.filter((x) => new Date(x.told).toDateString() === new Date(now).toDateString()).length, n = 0;
  if (!seen) { put('ns-told-at', now); return 0; } // a new list starts from now, not with yesterday's news
  let all = true; for (const w of names) {
    if (sent >= MAX_DAY) break; const got = await News.search(`"${w.name.replace(/"/g, '')}" when:1d`).catch(() => null); if (!got) { all = false; continue; }
    const hit = big(got, w.name, since).find((g) => !list.some((t) => News.similarTitle(t.title, g.x.title))); if (!hit) continue;
    const x = { ...hit.x, summary: '', name: w.name, told: now }; list.push(x); put('ns-told', list.slice(-30)); sent++; n++; // written down first: never twice
    tell({ kind: 'news', id: x.id, title: w.name, text: `${x.title} (${x.source} and ${hit.n - 1} more)`, open: 'news:' + x.id });
  }
  if (all) put('ns-told-at', now); return n;
}
export async function work(c, { morning = false, tell = () => {}, now = Date.now() } = {}) {
  News.prime(c); const t = morning ? now + 16 * 6e4 : now, day = News.editionDay(t), h = new Date(t).getHours(), early = h >= 6 && h < 11; // the alarm rings at 5:45 and makes the paper of 6 o'clock
  const ed = await News.ensureEdition(t).catch(() => null);
  if (early && ed?.day >= day && (ed.india.length || ed.global.length)) {
    await News.briefScript(ed).catch(() => {}); // first: it is what is listened to without internet
    if (setting('morning') && get('ns-morning-told', '') !== day) { put('ns-morning-told', day); tell({ kind: 'morning', id: 'morning', title: 'Your 3-minute briefing is ready', text: [ed.india[0], ed.global[0]].filter(Boolean).map((x) => x.title).join(' · '), open: 'brief' }); }
  }
  c.fresh?.(); await alerts(c, tell, now).catch(() => {});
  if (early && ed) await News.keepStories([...ed.india, ...ed.global]).catch(() => {});
}
/** The two switches, for the watchlist sheet. */
export function switches(h) {
  const N = window.Native; if (!N?.askTell) return []; const row = (k, t) => { const b = h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { const on = !(setting(k) && N.mayTell()); setting(k, on); if (on && !N.mayTell()) N.askTell(); paint(); } }), paint = () => { b.textContent = `${t}: ${setting(k) && N.mayTell() ? 'on' : 'off'}`; }; paint(); marks.push(paint); return b; }, marks = [];
  window.__mayTell = () => marks.forEach((f) => f()); return [row('news', 'Notify me of big news about these'), row('morning', 'Notify me when the morning briefing is ready')];
}
