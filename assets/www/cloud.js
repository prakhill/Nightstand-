// The library itself (books from Drive, your place, bookmarks, notes, shelves, reading days, devices) in one private file in your own Google Drive.
// Every device merges that file with what it holds: for each thing the newest change wins, and a deletion counts as a change.
import { joinItems, joinList, joinNews, LISTS } from './more.js';
import { S } from './store.js';
import { cloud as G, isDrive } from './device.js';
const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept */ } };
export const device = ls('ns-device') || (() => { const d = S.id(); put('ns-device', d); return d; })();
const firstSeen = ls('ns-first') || (() => { const t = Date.now(); put('ns-first', t); return t; })();
const same = (v) => v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map((x) => same(x === undefined ? null : x)).join() + ']' : '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + same(v[k])).join() + '}' : JSON.stringify(v);
export const stamp = (b) => Math.max(b.added || 0, b.posAt || 0, b.metaAt || 0);
const finAt = (b) => b?.doneAt || (b?.done ? b.posAt || 1 : 0); // finished or Read again: the last press counts, whatever page was opened since
const PLACE = ['pos', 'pct', 'done', 'doneAt', 'opened', 'posAt'], META = ['title', 'shelf', 'topic', 'field', 'kind', 'shelfBy', 'kindBy', 'metaAt', 'nameKeep'], pickKeys = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const SEEN_MS = 15 * 60 * 1000;
let known = null; const cache = async () => { if (known) return known; known = await S.getFile('library') || { books: {}, marks: {}, devices: {} }; for (const k of ['lists', 'news', 'pages', 'dirs']) if (known.extra?.[k]) { delete known.extra[k]; known.text = null; } /* kept by an older version that did not know them: read Drive once more */ return known; };
export function deviceInfo() {
  let d = {}; try { d = JSON.parse(window.Native?.deviceInfo?.() || '{}'); } catch { d = {}; }
  return { name: d.name || 'This device', model: d.model || '', ver: d.ver || '', ram: d.ram || navigator.deviceMemory || 0 };
}
export const devices = () => ls('ns-devices', {});
// what the file is: written once and then left alone, so devices do not keep correcting each other (name updates when metaAt is newer)
const fixed = (b, k) => k?.uri && k.pages ? pickKeys(k, ['uri', 'name', 'pages', 'size', 'added', 'mode', 'web', 'site']) : { uri: b.drive?.uri, name: b.drive?.title, pages: b.pages, size: b.size, added: b.added, mode: b.mode, web: b.web, site: b.site };
const pack = (b, k) => {
  const p = { ...fixed(b, k), added: Math.max(b.added || 0, k?.added || 0), ...(isDrive(b.drive?.uri) ? {} : { sha: b.drive?.sha }), ...pickKeys(b, PLACE), ...pickKeys(b, META) };
  if (b.drive?.title && (b.metaAt || 0) >= (k?.metaAt || 0)) p.name = b.drive.title;
  return p;
};
export const days = () => ls('ns-days', {});
export function addMinute(day) { const d = days(), m = d[device] ||= {}; m[day] = (m[day] || 0) + 1; put('ns-days', d); }
const normHours = (a) => Array.from({ length: 24 }, (_, i) => Math.max(0, Number(a?.[i]) || 0));
export const hours = () => ls('ns-hours', {});
export function addHour(hr = new Date().getHours()) { const h = hours(), a = normHours(h[device]), i = ((hr | 0) % 24 + 24) % 24; a[i]++; h[device] = a; put('ns-hours', h); }
// pages read, per device: by day (d), by hour (h), by book (b), and the day the counting of pages began (s). Before that day only minutes were counted.
export const pages = () => ls('ns-pages', {});
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100, slot = (p, v, s) => { const x = p[v] ||= { s }; x.d ||= {}; x.h = normHours(x.h); x.b ||= {}; return x; };
export function addPages(id, n, day, hr = new Date().getHours()) { const p = pages(), x = slot(p, device, day); x.d[day] = r2((x.d[day] || 0) + n); x.h[hr] = r2(x.h[hr] + n); x.b[id] = r2((x.b[id] || 0) + n); put('ns-pages', p); }
/** What the numbers are made of: pages by day over all devices, and the days with reading from the time of the minutes, which still count for the days in a row. */
export function readDays() {
  const sum = {}, old = {}; let since = ''; for (const x of Object.values(pages())) { if (x?.s && (!since || x.s < since)) since = x.s; for (const [k, n] of Object.entries(x?.d || {})) if (n > 0) sum[k] = (sum[k] || 0) + n; }
  for (const m of Object.values(days())) for (const [k, n] of Object.entries(m || {})) if (n > 0 && (!since || k <= since)) old[k] = 1; return { sum, old, since };
}
const SESS_GAP = 15 * 60 * 1000;
export const sess = () => ls('ns-sess', {});
export function noteSess(now = Date.now()) { const s = sess(), cur = s[device] ||= { n: 0, m: 0 }, last = Number(ls('ns-sess-at', 0)) || 0; if (!last || now - last >= SESS_GAP || now < last) cur.n = (cur.n || 0) + 1; cur.m = (cur.m || 0) + 1; cur.s ||= now; /* counting began */ put('ns-sess', s); put('ns-sess-at', now); }
export const pace = () => ls('ns-pace', {});
let lastTurn = null;
export function noteTurn(id, now = Date.now()) {
  if (!id || (typeof document !== 'undefined' && document.hidden)) { lastTurn = null; return; }
  const prev = lastTurn; lastTurn = { id, at: now };
  if (!prev || prev.id !== id) return;
  const dt = now - prev.at; if (dt < 5000 || dt > 600000) return;
  const p = pace(), cur = p[device] ||= { p: 0, m: 0 };
  cur.p = (cur.p || 0) + 1; cur.m = Math.round(((cur.m || 0) + dt / 60000) * 100) / 100; put('ns-pace', p);
}

// how long each book was read, per device, and when it was finished
export const readLog = () => ls('ns-read', {});
export function noteRead(id, f) { const l = readLog(), m = l[device] ||= {}; f(m[id] ||= { m: 0 }); put('ns-read', l); }
export function moveRead(from, to) {
  const pg = pages(), bs = pg[device]?.b; if (bs?.[from]) { bs[to] = Math.round(((bs[to] || 0) + bs[from]) * 100) / 100; delete bs[from]; put('ns-pages', pg); }
  const l = readLog(), m = l[device], x = m?.[from]; if (!x) return;
  const y = m[to] ||= { m: 0 }, d = x.d && y.d ? Math.max(x.d, y.d) : (x.d || y.d);
  m[to] = { ...x, ...y, m: (x.m || 0) + (y.m || 0), ...(d ? { d } : {}) };
  for (const k of ['t', 'k', 'kind', 'shelf']) if (!m[to][k] && x[k]) m[to][k] = x[k];
  delete m[from]; put('ns-read', l);
}

// synced Read later wish list (newest change wins, deletions are tombstones), dismissed recs, and cached book ratings
export const wish = () => ls('ns-wish', {});
export async function saveWish(id, item) {
  const w = wish(), at = Math.max(Date.now(), (S.gone.get('wish/' + id) || 0) + 1);
  w[id] = { ...item, id, updated: at }; put('ns-wish', w);
  if (S.gone.delete('wish/' + id)) S.purge?.('gone', 'wish/' + id);
  S.ontouch();
}
export async function removeWish(id) {
  const w = wish(); delete w[id]; put('ns-wish', w);
  if (known?.wish) delete known.wish[id];
  await S.remove0('wish', id);
}
export const dismissed = () => ls('ns-dismiss', {});
export function dismiss(key) { const d = dismissed(); d[key] = Date.now(); put('ns-dismiss', d); S.ontouch(); }
export const ratings = () => ls('ns-ratings', {});
export function setRating(bookId, data) { const r = ratings(); r[bookId] = { ...data, at: Date.now() }; put('ns-ratings', r); S.ontouch(); }
export function moveRating(from, to) { const r = ratings(); if (!r[from]) return; if (!r[to] || (r[from].at || 0) > (r[to].at || 0)) r[to] = r[from]; delete r[from]; put('ns-ratings', r); }

const KNOWN_TOP = new Set(['v', 'books', 'marks', 'gone', 'days', 'read', 'hours', 'sess', 'pace', 'pages', 'devices', 'folders', 'colors', 'queue', 'learn', 'goal', 'wish', 'dismissed', 'ratings', 'lists', 'news', 'dirs']);
const cleanLearn = (x) => {
  if (!x || typeof x !== 'object') return null;
  const done = x.done && typeof x.done === 'object' ? { ...x.done } : {}, ts = x.ts && typeof x.ts === 'object' ? { ...x.ts } : {}, pos = x.pos && typeof x.pos === 'object' ? { ...x.pos } : {};
  const at = x.at && typeof x.at.id === 'string' && typeof x.at.day === 'string' ? { id: x.at.id, day: x.at.day } : null;
  let updated = 0; for (const v of Object.values(ts)) if (v > updated) updated = v; for (const v of Object.values(pos)) if (v?.[1] > updated) updated = v[1];
  return { ...(at ? { at } : {}), done, ts, pos, updated };
};
const mergeLearn = (a, b) => {
  const A = cleanLearn(a), B = cleanLearn(b); if (!A) return B; if (!B) return A;
  const done = {}, ts = {}, pos = {}; let at = null;
  for (const k of new Set([...Object.keys(A.ts), ...Object.keys(B.ts), ...Object.keys(A.done), ...Object.keys(B.done)])) {
    if (k === '@') continue;
    const ta = A.ts[k] || (A.done[k] ? Date.parse(A.done[k] + 'Z') || 1 : 0), tb = B.ts[k] || (B.done[k] ? Date.parse(B.done[k] + 'Z') || 1 : 0);
    if (tb > ta) { ts[k] = tb; if (B.done[k]) done[k] = B.done[k]; } else if (ta > 0) { ts[k] = ta; if (A.done[k]) done[k] = A.done[k]; }
  }
  const aa = A.ts['@'] || 0, ab = B.ts['@'] || 0;
  if (ab > aa && B.at) { at = B.at; ts['@'] = ab; } else if (aa > 0 && A.at) { at = A.at; ts['@'] = aa; } else { at = B.at || A.at; }
  for (const k of new Set([...Object.keys(A.pos), ...Object.keys(B.pos)])) { const p = (B.pos[k]?.[1] || 0) > (A.pos[k]?.[1] || 0) ? B.pos[k] : A.pos[k]; if (p) pos[k] = p; }
  let updated = 0; for (const v of Object.values(ts)) if (v > updated) updated = v; for (const v of Object.values(pos)) if (v?.[1] > updated) updated = v[1];
  return { ...(at ? { at } : {}), done, ts, pos, updated };
};
// the note that a folder (or this subfolder) was removed, if it was: a book never carries such a folder
const dirGone = (d, f) => { const g = d?.k && Object.hasOwn(f || {}, d.k) ? f[d.k] : null; return g && (g.rm || (d.s && g.skip?.includes(d.s))) ? g : null; };
function build(outNow) {
  const o = { ...(known.extra || {}), v: 1, books: {}, marks: {}, gone: Object.fromEntries(S.gone), days: days(), read: readLog(), devices: {} }, dead = (k, at) => (S.gone.get(k) || 0) >= at;
  const hrs = hours(); if (Object.keys(hrs).length) { o.hours = {}; for (const [v, a] of Object.entries(hrs)) o.hours[v] = normHours(a); }
  const ss = sess(); if (Object.keys(ss).length) o.sess = ss;
  const pc = pace(); if (Object.keys(pc).length) o.pace = pc;
  const pg = pages(); if (Object.keys(pg).length) o.pages = pg;
  for (const [id, b] of Object.entries(known.books || {})) if (!S.books.has(id) && !dead('books/' + id, stamp(b))) o.books[id] = b; // seen on another device only
  for (const [id, m] of Object.entries(known.marks || {})) if (o.books[m.book] && !dead('marks/' + id, m.updated || 0)) o.marks[id] = m;
  for (const [id, b] of S.books) { const k = known.books?.[id], p = pack(b, k); if ((k?.posAt || 0) > (b.posAt || 0)) { for (const x of PLACE) delete p[x]; Object.assign(p, pickKeys(k, PLACE)); } const d = finAt(k) > finAt(b) ? k : b, at = finAt(d);
    if (at) { // versions up to 1.43 do not know doneAt: they drop it, and take the finished mark away when a page is looked up
      p.done = !!d.done; p.doneAt = at; const old = k && k.doneAt === undefined; if (old && !!k.done !== p.done && (k.posAt || 0) >= (p.posAt || 0)) p.posAt = (k.posAt || 0) + 1; // a newer stamp, so that they accept it
      if (p.done ? (p.posAt || 1) === at : old && !k.done) delete p.doneAt; // it says the same without: nobody has to write it again and again
    }
    o.books[id] = p; } // never send an older place than the one already shared
  for (const [id, m] of S.marks) if (m.t !== 'cfg' && S.books.has(m.book)) o.marks[id] = m;
  const f = S.marks.get('cfg-folders'); o.folders = f ? { at: f.updated || 0, list: (f.folders || []).filter((x) => isDrive(x.uri)) } : known.folders;
  const cl = S.marks.get('cfg-colors'); if (cl || known.colors) o.colors = cl ? { at: cl.updated || 0, map: cl.map || {} } : known.colors;
  const qu = S.marks.get('cfg-queue'); if (qu || known.queue) o.queue = qu ? { at: qu.updated || 0, list: qu.list || [] } : known.queue;
  const gl = S.marks.get('cfg-goal'); if (gl || known.goal) o.goal = gl && (gl.updated || 0) >= (known.goal?.at || 0) ? { at: gl.updated || 0, week: gl.week || 0, month: gl.month || 0, year: gl.year || 0 } : known.goal;
  for (const n of LISTS) { const m = joinList(n, known.lists?.[n], S.marks.get('cfg-' + n)?.items); if (Object.keys(m).length) (o.lists ||= {})[n] = m; }
  // imported folders: what was removed (f) and where each book came from (b). A part of its own, because versions up to 1.57 hand on a part they do not know, but drop unknown words inside a book
  const df = joinItems(known.dirs?.f, S.marks.get('cfg-dirs')?.items), db = {}; for (const id of Object.keys(o.books)) { const l = S.books.get(id), k = known.dirs?.b?.[id], x = (l?.dirAt || 0) > (k?.at || 0) ? { ...(l.dir ? { dir: l.dir } : {}), at: l.dirAt } : k, g = dirGone(x?.dir, df); if (x) db[id] = g ? { at: Math.max(x.at || 0, g.at || 0) } : x; }
  if (Object.keys(df).length || Object.keys(db).length) o.dirs = { f: df, b: db };
  const nw = joinNews(known.news, S.marks.get('cfg-news')); if (nw.at || Object.keys(nw.tabs).length) o.news = nw;
  const ln = S.marks.get('cfg-learn'); if (ln || known.learn) { const m = mergeLearn(known.learn, ln); if (m) o.learn = m; }
  const mw = {}; for (const [id, x] of Object.entries({ ...(known.wish || {}), ...wish() })) if (x && !dead('wish/' + id, x.updated || 0)) { const a = known.wish?.[id], b = wish()[id]; mw[id] = a && b ? ((b.updated || 0) >= (a.updated || 0) ? b : a) : (b || a); }
  if (Object.keys(mw).length) o.wish = mw;
  const md = { ...(known.dismissed || {}) }; for (const [k, at] of Object.entries(dismissed())) md[k] = Math.max(md[k] || 0, at || 0);
  if (Object.keys(md).length) o.dismissed = md;
  const mr = {}; for (const [id, x] of Object.entries({ ...(known.ratings || {}), ...ratings() })) if (x && o.books[id]) { const a = known.ratings?.[id], b = ratings()[id]; mr[id] = a && b ? ((b.at || 0) >= (a.at || 0) ? b : a) : (b || a); }
  if (Object.keys(mr).length) o.ratings = mr;
  // devices map: never rewrite library.json solely for last-seen more often than every 15 minutes
  const merged = { ...(known.devices || {}), ...devices() };
  for (const [id, d] of Object.entries(merged)) if (id !== device && d && !dead('devices/' + id, d.seen || 0)) o.devices[id] = d;
  const inf = deviceInfo(), prev = known.devices?.[device] || devices()[device] || {}, now = Date.now();
  const stale = !prev.seen || now - prev.seen >= SEEN_MS || !!prev.signedOut !== !!outNow || prev.name !== inf.name || prev.model !== inf.model || prev.ver !== inf.ver || (S.gone.get('devices/' + device) || 0) >= (prev.seen || 0);
  const me = { name: inf.name, model: inf.model, ver: inf.ver, first: prev.first ? Math.min(prev.first, firstSeen) : firstSeen, seen: outNow || stale ? now : prev.seen, ...(outNow ? { signedOut: true } : {}) };
  o.devices[device] = me;
  if (!outNow && (S.gone.get('devices/' + device) || 0) >= me.seen) me.seen = (S.gone.get('devices/' + device) || 0) + 1;
  return o;
}
async function merge(r, reading) {
  let news = 0; const gone = (k, at) => Math.max(S.gone.get(k) || 0, r.gone?.[k] || 0) >= at;
  for (const [k, at] of Object.entries(r.gone || {})) {
    if ((S.gone.get(k) || 0) >= at) continue; const idx = k.indexOf('/'); if (idx < 0) continue; const c = k.slice(0, idx), id = k.slice(idx + 1);
    if (c === 'devices') { await S.remove0('devices', id, at); const ds = devices(); if (ds[id] && (ds[id].seen || 0) <= at) { delete ds[id]; put('ns-devices', ds); } continue; }
    if (c === 'wish') { await S.remove0('wish', id, at); const ws = wish(); if (ws[id] && (ws[id].updated || 0) <= at) { delete ws[id]; put('ns-wish', ws); news++; } continue; }
    if (c !== 'books' && c !== 'marks') continue; const l = S[c].get(id);
    if (l && (c === 'books' ? stamp(l) : l.updated || 0) > at) continue; if (c === 'books' && l && (id === reading || (!l.drive?.off && (l.chg || 0) > (l.drive?.saved || 0)) || (l.drive?.off && S.marksOf(id).some((m) => (m.updated || 0) > at)))) { l.metaAt = Math.max(Date.now(), at + 1); await S.save0('books', id, l, true); news++; continue; } // open, or holding notes that are not in the file yet: it stays, on every device
    if (c === 'books' && l) { for (const m of S.marksOf(id)) await S.purge('marks', m.id); await S.forget(id); } await S.remove0(c, id, at); news++;
  }
  for (const [id, b] of Object.entries(r.books || {})) {
    if (gone('books/' + id, stamp(b))) continue; const l = S.books.get(id);
    if (l) known.books[id] = b; if (!l) { if (!isDrive(b.uri)) { if (stamp(known.books[id] || {}) <= stamp(b)) known.books[id] = b; continue; } /* never an older state than the one brought back here */ const { uri, name, sha, ...rest } = b; await S.save0('books', id, { ...rest, drive: { uri, title: name, place: 'Google Drive', sha: '', saved: 0 } }, true); news++; continue; }
    const fl = finAt(l), fb = finAt(b), was = !!l.done; let hit = false; if ((b.posAt || 0) > (l.posAt || 0) && id !== reading) { Object.assign(l, { done: false }, pickKeys(b, PLACE), { opened: Math.max(b.opened || 0, l.opened || 0) || undefined }); hit = true; } else if ((b.opened || 0) > (l.opened || 0) && id !== reading) { l.opened = b.opened; hit = true; } if (fb > fl) { l.done = !!b.done; l.doneAt = fb; hit = true; } else if (fl) { l.done = was; l.doneAt = fl; } if ((b.metaAt || 0) > (l.metaAt || 0)) { const keepNew = b.kind === undefined && b.topic === undefined && b.field === undefined && b.shelfBy === undefined && b.kindBy === undefined && b.shelf === l.shelf; delete l.shelf; delete l.nameKeep; if (!keepNew) { delete l.topic; delete l.field; delete l.kind; delete l.shelfBy; delete l.kindBy; } Object.assign(l, pickKeys(b, META)); if (b.name && l.drive) l.drive.title = b.name; hit = true; } if (hit) { await S.save0('books', id, l, true); news++; }
  }
  for (const [id, m] of Object.entries(r.marks || {})) {
    if (gone('marks/' + id, m.updated || 0)) continue; if (!S.books.has(m.book)) { if (r.books?.[m.book] && !gone('books/' + m.book, stamp(r.books[m.book]))) { if ((known.marks[id]?.updated || 0) <= (m.updated || 0)) known.marks[id] = m; } continue; }
    const l = S.marks.get(id); if (!l || (l.updated || 0) < (m.updated || 0)) { await S.save0('marks', id, m, true); news++; }
  }
  if (r.dirs) {
    const c = S.marks.get('cfg-dirs')?.items || {}, m = joinItems(c, r.dirs.f); if (same(m) !== same(c)) { await S.save0('marks', 'cfg-dirs', { t: 'cfg', book: '-', items: m }, true); news++; }
    known.dirs = { f: joinItems(known.dirs?.f, r.dirs.f), b: joinItems(known.dirs?.b, r.dirs.b) };
    for (const [id, x] of Object.entries(r.dirs.b || {})) { const l = S.books.get(id); if (!l || !x || (x.at || 0) <= (l.dirAt || 0)) continue; if (x.dir?.k) l.dir = x.dir; else delete l.dir; l.dirAt = x.at; await S.save0('books', id, l, true); news++; }
    for (const [id, l] of [...S.books]) { const g = dirGone(l.dir, m); if (g && S.books.get(id) === l) { delete l.dir; l.dirAt = Math.max(l.dirAt || 0, g.at || 0); await S.save0('books', id, l, true); news++; } } // a book that stayed although its folder went
  }
  if (r.days) { const d = days(); for (const [v, m] of Object.entries(r.days)) for (const [k, n] of Object.entries(m)) (d[v] ||= {})[k] = Math.max(d[v][k] || 0, n); put('ns-days', d); }
  if (r.hours) { const h = hours(); for (const [v, a] of Object.entries(r.hours)) if (Array.isArray(a)) { const cur = normHours(h[v]); for (let i = 0; i < 24; i++) cur[i] = Math.max(cur[i], Math.max(0, Number(a[i]) || 0)); h[v] = cur; } put('ns-hours', h); }
  if (r.sess) { const s = sess(); for (const [v, x] of Object.entries(r.sess)) if (x && typeof x === 'object') { const cur = s[v] ||= { n: 0, m: 0 }; cur.n = Math.max(cur.n || 0, Number(x.n) || 0); cur.m = Math.max(cur.m || 0, Number(x.m) || 0); if (Number(x.s) > 0) cur.s = Math.min(cur.s || Infinity, Number(x.s)); } put('ns-sess', s); }
  if (r.pace) { const p = pace(); for (const [v, x] of Object.entries(r.pace)) if (x && typeof x === 'object') { const cur = p[v] ||= { p: 0, m: 0 }; cur.p = Math.max(cur.p || 0, Number(x.p) || 0); cur.m = Math.max(cur.m || 0, Number(x.m) || 0); } put('ns-pace', p); }
  if (r.pages) {
    const p = pages(); for (const [v, x] of Object.entries(r.pages)) if (x && typeof x === 'object') { const cur = slot(p, v, x.s); if (x.s && (!cur.s || x.s < cur.s)) cur.s = x.s; for (const f of ['d', 'b']) for (const [k, n] of Object.entries(x[f] || {})) cur[f][k] = Math.max(cur[f][k] || 0, Number(n) || 0); const h = normHours(x.h); for (let i = 0; i < 24; i++) cur.h[i] = Math.max(cur.h[i], h[i]); } put('ns-pages', p);
  }
  // R5: take the larger minutes per book instead of replacing a device's whole log; preserve kind/shelf/t/k deterministically across old/new versions
  if (r.read) {
    const l = readLog();
    for (const [v, m] of Object.entries(r.read)) {
      const dst = l[v] ||= {};
      for (const [bid, x] of Object.entries(m || {})) {
        if (!x || typeof x !== 'object') continue;
        const cur = dst[bid] ||= { m: 0 }, prevM = cur.m || 0, nextM = x.m || 0, prevD = cur.d || 0, nextD = x.d || 0;
        cur.m = Math.max(prevM, nextM);
        if (nextD && (!prevD || nextD > prevD)) { cur.d = nextD; if (x.t) cur.t = x.t; if (x.k) cur.k = x.k; }
        else { if (x.t && (!cur.t || (nextD === prevD && x.t > cur.t))) cur.t = x.t; if (x.k && (!cur.k || (nextD === prevD && x.k > cur.k))) cur.k = x.k; }
        for (const f of ['kind', 'shelf']) if (x[f] && (!cur[f] || nextM > prevM || (nextM === prevM && (nextD > prevD || (nextD === prevD && x[f] > cur[f]))))) cur[f] = x[f];
      }
    }
    put('ns-read', l);
  }
  for (const [k, v] of Object.entries(r)) if (!KNOWN_TOP.has(k) && v !== undefined) (known.extra ||= {})[k] = v;
  const f = S.marks.get('cfg-folders'); if (r.folders && r.folders.at > (f?.updated || 0)) { await S.save0('marks', 'cfg-folders', { t: 'cfg', book: '-', folders: [...(f?.folders || []).filter((x) => !isDrive(x.uri)), ...r.folders.list], updated: r.folders.at }, true); news++; }
  const cl = S.marks.get('cfg-colors'); if (r.colors && r.colors.at > (cl?.updated || 0)) { await S.save0('marks', 'cfg-colors', { t: 'cfg', book: '-', map: r.colors.map || {}, updated: r.colors.at }, true); news++; }
  const qu = S.marks.get('cfg-queue'); if (r.queue && r.queue.at > (qu?.updated || 0)) { await S.save0('marks', 'cfg-queue', { t: 'cfg', book: '-', list: r.queue.list || [], updated: r.queue.at }, true); news++; }
  const gl = S.marks.get('cfg-goal'); if (r.goal && r.goal.at > (gl?.updated || 0)) { await S.save0('marks', 'cfg-goal', { t: 'cfg', book: '-', week: r.goal.week || 0, month: r.goal.month || 0, year: r.goal.year || 0, updated: r.goal.at }, true); news++; }
  for (const n of LISTS) if (r.lists?.[n]) { const c = S.marks.get('cfg-' + n)?.items || {}, m = joinList(n, c, r.lists[n]); if (same(m) !== same(c)) { await S.save0('marks', 'cfg-' + n, { t: 'cfg', book: '-', items: m }, true); news++; } (known.lists ||= {})[n] = joinList(n, known.lists?.[n], r.lists[n]); }
  if (r.news) { const c = S.marks.get('cfg-news'), m = joinNews(c, r.news); if (!c || same(m) !== same(joinNews(c))) { await S.save0('marks', 'cfg-news', { t: 'cfg', book: '-', ...m, updated: Math.max(Date.now(), (c?.updated || 0) + 1) }, true); news++; } known.news = joinNews(known.news, r.news); }
  const ln = S.marks.get('cfg-learn'); if (r.learn) { const m = mergeLearn(ln, r.learn); if (m && (!ln || same(m) !== same(cleanLearn(ln)))) { await S.save0('marks', 'cfg-learn', { t: 'cfg', book: '-', ...m }, true); news++; } }
  if (r.devices) {
    const ds = devices(); known.devices ||= {};
    for (const [id, d] of Object.entries(r.devices)) {
      if (!d || gone('devices/' + id, d.seen || 0)) continue;
      const cur = ds[id];
      if (!cur || (d.seen || 0) > (cur.seen || 0)) ds[id] = { ...d, first: cur?.first ? Math.min(cur.first, d.first || cur.first) : d.first };
      known.devices[id] = ds[id];
    }
    for (const id of Object.keys(ds)) if (gone('devices/' + id, ds[id]?.seen || 0)) { delete ds[id]; delete known.devices[id]; }
    put('ns-devices', ds);
  }
  if (r.wish) {
    const ws = wish(); known.wish ||= {};
    for (const [id, x] of Object.entries(r.wish)) {
      if (!x || gone('wish/' + id, x.updated || 0)) continue;
      const cur = ws[id];
      if (!cur || (x.updated || 0) > (cur.updated || 0)) { ws[id] = x; news++; }
      known.wish[id] = ws[id];
    }
    for (const id of Object.keys(ws)) if (gone('wish/' + id, ws[id]?.updated || 0)) { delete ws[id]; delete known.wish[id]; news++; }
    put('ns-wish', ws);
  }
  if (r.dismissed) {
    const dm = dismissed(); known.dismissed ||= {};
    for (const [k, at] of Object.entries(r.dismissed)) { if ((at || 0) > (dm[k] || 0)) dm[k] = at; known.dismissed[k] = dm[k]; }
    put('ns-dismiss', dm);
  }
  if (r.ratings) {
    const rt = ratings(); known.ratings ||= {};
    for (const [id, x] of Object.entries(r.ratings)) {
      if (!x) continue;
      const cur = rt[id];
      if (!cur || (x.at || 0) > (cur.at || 0)) { rt[id] = x; news++; }
      known.ratings[id] = rt[id];
    }
    put('ns-ratings', rt);
  }
  known.folders = r.folders || known.folders; known.colors = r.colors || known.colors; known.queue = r.queue || known.queue; known.goal = r.goal || known.goal; known.learn = r.learn ? mergeLearn(known.learn, r.learn) : (mergeLearn(known.learn, ln) || known.learn); return news;
}
export const state = { at: ls('ns-synced', 0), err: null, busy: false };
let running = null, again = false;
// brings the other devices' changes in and sends this one's out; safe to call at any time
let restoring = null; // while a backup is brought back, everyone else waits for it
export const sync = (reading, changed, outNow = false) => restoring ? restoring.then(() => true, () => false) : start(reading, changed, outNow);
function start(reading, changed, outNow = false) {
  if (!G.connected() || !S.booted) return Promise.resolve(false); if (running && !outNow) { again = true; return running; }
  const run = async () => {
    state.busy = true; let news = 0;
    try {
      await cache();
      for (let i = 0; i < 4; i++) {
        again = false; const files = await G.shelf.find(), seen = ls('ns-shelf', ''), sum = files.map((f) => f.md5Checksum).join(); let text = known.text;
        if (sum !== seen || !text || outNow) { text = null; for (const f of files) { const r = await G.shelf.read(f.id); if (r?.v > 1) throw { code: 'Update Nightstand: another device uses a newer version.' }; news += await merge(r, reading?.()); if (files.length === 1) text = same(r); } }
        const o = build(outNow), mine = same(o); if (mine !== text || files.length > 1) {
          const now = await G.shelf.find(); if (now.map((f) => f.md5Checksum).join() !== sum) continue; // another device wrote meanwhile: take that in first
          const w = await G.shelf.write(files[0]?.id, mine); for (const f of files.slice(1)) await G.shelf.drop(f.id); put('ns-shelf', w.sha);
        } else put('ns-shelf', sum);
        known = { books: o.books, marks: o.marks, folders: o.folders, colors: o.colors, queue: o.queue, learn: o.learn, goal: o.goal, devices: o.devices, wish: o.wish, dismissed: o.dismissed, ratings: o.ratings, lists: o.lists, news: o.news, dirs: o.dirs, ...(known.extra ? { extra: known.extra } : {}), text: mine };
        put('ns-devices', o.devices); await S.putFile('library', known); if (!again || outNow) break;
      }
      state.at = Date.now(); put('ns-synced', state.at); state.err = null; if (!outNow) setTimeout(() => backupDaily().catch(() => {}), 3000); return true;
    } catch (e) { state.err = e?.code || 'offline'; if (!e?.code) console.warn(e); return false; } finally { state.busy = false; if (running === p) running = null; changed?.(news); }
  };
  const p = (outNow && running ? running.catch(() => {}).then(run) : run());
  return running = p;
}
/* ---- a copy of everything once a day, in Nightstand / Backups in Drive ---- */
const two = (n) => String(n).padStart(2, '0'), dayName = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, KEEP = 30;
export const backups = async () => (await G.backups()).filter((f) => /^Nightstand \d{4}-\d\d-\d\d/.test(f.name)).sort((a, b) => b.name.replace('.json', '').localeCompare(a.name.replace('.json', '')));
export async function backup(name = `Nightstand ${dayName(new Date())} ${two(new Date().getHours())}.${two(new Date().getMinutes())}`) {
  if (!G.connected() || !S.booted) throw { code: 'auth' }; await cache(); const o = build(false); if (!Object.keys(o.books).length) return false; // an empty library never takes the place of a full one
  await G.keep(name + '.json', new Blob([JSON.stringify(o)], { type: 'application/json' })); for (const f of (await backups().catch(() => [])).slice(KEEP)) await G.shelf.drop(f.id).catch(() => {}); // the copy is made: tidying up may wait
  put('ns-backup', dayName(new Date())); return true;
}
let daily = null; export const backupDaily = () => daily ||= makeDaily().finally(() => { daily = null; });
async function makeDaily() { // after the first good sync of the day; the other device sees it and does not make a second one
  const day = dayName(new Date()); if (ls('ns-backup', '') === day || !state.at || state.err || restoring || !S.books.size && !Object.keys(known?.books || {}).length) return false;
  if ((await backups()).some((f) => f.name.includes(day))) { put('ns-backup', day); return false; } return backup(`Nightstand ${day}`);
}
/** Everything in the backup counts as the newest change: deleted things come back, changed things go back; what was added since stays. */
const newest = (o) => typeof o === 'number' ? (o > 1e12 && o < 9e12 ? o : 0) : o && typeof o === 'object' ? Object.values(o).reduce((m, v) => Math.max(m, newest(v)), 0) : 0; // the latest moment written anywhere in it
export function restore(id) { if (restoring) return restoring; const p = bringBack(id); restoring = p; return p.finally(() => { restoring = null; }); }
async function bringBack(id) {
  await running?.catch(() => {}); if (!await start()) throw { code: state.err || 'offline' }; // first take in what the other device did
  const r = await G.shelf.read(id); if (r?.v !== 1 || !r.books || !r.marks) throw { code: 'This file is not a Nightstand backup.' };
  await backup(); // the state of this moment, so that this can be undone too
  const now = Math.max(Date.now(), newest(known), newest(build(false)), newest(Object.fromEntries(S.gone)), newest([...S.marks.values()])) + 1; // later than everything there is, also after a device whose clock runs ahead
  const at = (o) => o && { ...o, at: now }, each = (o, f) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])), ln = r.learn;
  const dirs = Object.fromEntries(Object.keys(S.marks.get('cfg-dirs')?.items || {}).map((k) => [k, {}])); // a folder removed after this backup was made counts as there again
  const x = { v: 1, days: r.days, hours: r.hours, sess: r.sess, pace: r.pace, pages: r.pages, read: r.read, gone: {},
    books: each(r.books, (b) => ({ ...b, posAt: now, metaAt: now, done: !!b.done, doneAt: now })), marks: each(r.marks, (m) => ({ ...m, updated: now })),
    folders: at(r.folders), colors: at(r.colors), queue: at(r.queue), goal: at(r.goal), wish: each(r.wish, (w) => ({ ...w, updated: now })), ratings: each(r.ratings, at),
    lists: each(r.lists, (l) => each(l, at)), dirs: { f: each({ ...dirs, ...(r.dirs?.f || {}) }, at), b: each(r.dirs?.b || {}, at) }, learn: ln && { ...ln, ts: { ...each({ ...(ln.done || {}), ...(ln.ts || {}) }, () => now), ...(ln.at ? { '@': now } : {}) }, pos: each(ln.pos || {}, (p) => [p[0], now]) } };
  await merge(x); await S.putFile('library', known); // kept here at once: should Drive not answer now, the next sync takes it there
  const synced = await start(); return { synced, books: Object.keys(r.books).length, marks: Object.keys(r.marks).length };
}
/** Best-effort: mark this device signed out in Drive before the token is dropped. */
export async function signOut() {
  if (!G.connected() || !S.booted || navigator.onLine === false) return false;
  try { return await Promise.race([sync(() => null, null, true), new Promise((r) => setTimeout(() => r(false), 5000))]); } catch { return false; }
}
/** Removes an old device entry (tombstone; comes back if that device syncs again). Does not sign it out. */
export async function removeDevice(id) {
  if (!id || id === device) return;
  await cache();
  const ds = devices(); delete ds[id]; put('ns-devices', ds);
  if (known.devices) delete known.devices[id];
  await S.remove0('devices', id);
}
// a book seen on another device or before a reinstall: its place and notes come back when the same file is opened here
export async function recall(id, sha) {
  await cache(); const k = known.books[id] ? id : Object.keys(known.books).find((x) => sha && known.books[x].sha === sha && !S.books.has(x)); if (!k) return null;
  const d = known.dirs?.b?.[k]; return { book: { ...known.books[k], ...(d ? { dir: d.dir, dirAt: d.at } : {}) }, marks: Object.entries(known.marks).filter(([, m]) => m.book === k).map(([mid, m]) => [mid.replace(k, id), { ...m, book: id }]) };
}
export function forget() { known = null; S.dropFile('library'); for (const k of ['ns-shelf', 'ns-synced', 'ns-devices']) try { localStorage.removeItem(k); } catch { /* fine */ } state.at = 0; state.err = null; }
