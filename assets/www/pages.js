// Pages really read, for the reading numbers. A piece of a book, lesson or story counts once it has stood on the screen for three seconds,
// and only once a day: a screen left open adds nothing, neither does leafing through or going back over the same page.
import * as Cloud from './cloud.js';
const REST = 3000, SIGNS = 1800, KEY = 'ns-seen'; // letters on one page of a printed book
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let seen = null; // today: what was already counted, per book, as pieces [from, to]
function today() { const k = day(); if (seen?.day !== k) { try { seen = seen || JSON.parse(localStorage.getItem(KEY)); } catch { seen = null; } if (seen?.day !== k || !seen.ids) seen = { day: k, ids: {} }; } return seen.ids; }
/** How much of this piece is new today; it is remembered as read. */
export function fresh(id, a, b) {
  if (!(b > a)) return 0; const ids = today(), out = []; let n = b - a, x = a, y = b;
  for (const [p, q] of ids[id] || []) { n -= Math.max(0, Math.min(b, q) - Math.max(a, p)); if (q < x - 1e-6 || p > y + 1e-6) out.push([p, q]); else { x = Math.min(x, p); y = Math.max(y, q); } }
  ids[id] = [...out, [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]]; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* full */ }
  return n > 1e-3 ? n : 0;
}
/** The same book under another name (a phone file that went to Drive). */
export function move(from, to) { const ids = today(); if (!ids[from]) return; for (const [p, q] of ids[from]) fresh(to, p, q); delete ids[from]; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* full */ } }
let ctx = null, timer = 0, at = '', was = null;
const credit = (id, n) => { if (n > 0) { Cloud.addPages(id, n, day()); ctx.read?.(id); } };
/** Told at every change of the page on the screen. */
export function shown() {
  const s = ctx?.screen(), k = s ? `${s.id}|${s.a}|${s.b}` : ''; if (k === at) return; at = k; clearTimeout(timer); if (!s) return;
  timer = setTimeout(() => { const n = ctx.screen(); if (!n || `${n.id}|${n.a}|${n.b}` !== k) { at = ''; return; } if (document.hidden && !ctx.listening()) { at = ''; return; } credit(n.id, fresh(n.id, n.a, n.b)); }, REST);
}
// a lesson or a news story is scrolled: what was there at one look and still at the next one, three seconds later, was read
function look() {
  const s = !document.hidden && ctx.story(); let now = null;
  if (s?.body && s.view) { const r = s.body.getBoundingClientRect(), v = s.view.getBoundingClientRect(), len = s.body.textContent.length; if (r.height > 0 && len > 60) now = { k: `${s.id}/${s.key}/${s.kind}`, a: Math.max(0, (v.top - r.top) / r.height), b: Math.min(1, (v.bottom - r.top) / r.height), n: len / SIGNS }; }
  if (now && was?.k === now.k) credit(s.id, fresh(s.id + '/' + s.key, Math.max(now.a, was.a), Math.min(now.b, was.b)) * now.n); was = now;
}
export function setup(c) { ctx = c; setInterval(look, REST); document.addEventListener('visibilitychange', () => { at = ''; was = null; if (!document.hidden) shown(); }); }
