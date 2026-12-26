// The library itself (books from Drive, your place, bookmarks, notes, shelves, reading days) in one private file in your own Google Drive.
// Every device merges that file with what it holds: for each thing the newest change wins, and a deletion counts as a change.
import { S } from './store.js';
import { cloud as G, isDrive } from './device.js';
const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept */ } };
export const device = ls('ns-device') || (() => { const d = S.id(); put('ns-device', d); return d; })();
const same = (v) => v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map((x) => same(x === undefined ? null : x)).join() + ']' : '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + same(v[k])).join() + '}' : JSON.stringify(v);
export const stamp = (b) => Math.max(b.added || 0, b.posAt || 0, b.metaAt || 0);
const PLACE = ['pos', 'pct', 'done', 'opened', 'posAt'], META = ['title', 'shelf', 'metaAt'], pickKeys = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
let known = null; const cache = async () => known ||= await S.getFile('library') || { books: {}, marks: {} };
// what the file is: written once and then left alone, so devices do not keep correcting each other
const fixed = (b, k) => k?.uri && k.pages ? pickKeys(k, ['uri', 'name', 'pages', 'size', 'added', 'mode', 'web', 'site']) : { uri: b.drive?.uri, name: b.drive?.title, pages: b.pages, size: b.size, added: b.added, mode: b.mode, web: b.web, site: b.site };
const pack = (b, k) => ({ ...fixed(b, k), added: Math.max(b.added || 0, k?.added || 0), ...(isDrive(b.drive?.uri) ? {} : { sha: b.drive?.sha }), ...pickKeys(b, PLACE), ...pickKeys(b, META) });
export const days = () => ls('ns-days', {});
export function addMinute(day) { const d = days(), m = d[device] ||= {}; m[day] = (m[day] || 0) + 1; put('ns-days', d); }

// how long each book was read, per device, and when it was finished
export const readLog = () => ls('ns-read', {});
export function noteRead(id, f) { const l = readLog(), m = l[device] ||= {}; f(m[id] ||= { m: 0 }); put('ns-read', l); }
export function moveRead(from, to) { const l = readLog(), m = l[device], x = m?.[from]; if (!x) return; const y = m[to] ||= { m: 0 }; m[to] = { ...x, ...y, m: x.m + y.m }; delete m[from]; put('ns-read', l); }

function build() {
  const o = { v: 1, books: {}, marks: {}, gone: Object.fromEntries(S.gone), days: days(), read: readLog() }, dead = (k, at) => (S.gone.get(k) || 0) >= at;
  for (const [id, b] of Object.entries(known.books)) if (!S.books.has(id) && !dead('books/' + id, stamp(b))) o.books[id] = b; // seen on another device only
  for (const [id, m] of Object.entries(known.marks)) if (o.books[m.book] && !dead('marks/' + id, m.updated || 0)) o.marks[id] = m;
  for (const [id, b] of S.books) { const k = known.books[id], p = pack(b, k); if ((k?.posAt || 0) > (b.posAt || 0)) { for (const x of PLACE) delete p[x]; Object.assign(p, pickKeys(k, PLACE)); } o.books[id] = p; } // never send an older place than the one already shared
  for (const [id, m] of S.marks) if (m.t !== 'cfg' && S.books.has(m.book)) o.marks[id] = m;
  const f = S.marks.get('cfg-folders'); o.folders = f ? { at: f.updated || 0, list: (f.folders || []).filter((x) => isDrive(x.uri)) } : known.folders; return o;
}
async function merge(r, reading) {
  let news = 0; const gone = (k, at) => Math.max(S.gone.get(k) || 0, r.gone?.[k] || 0) >= at;
  for (const [k, at] of Object.entries(r.gone || {})) {
    if ((S.gone.get(k) || 0) >= at) continue; const [c, id] = [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)]; if (c !== 'books' && c !== 'marks') continue; const l = S[c].get(id);
    if (l && (c === 'books' ? stamp(l) : l.updated || 0) > at) continue; if (c === 'books' && l && (id === reading || (!l.drive?.off && (l.chg || 0) > (l.drive?.saved || 0)) || (l.drive?.off && S.marksOf(id).some((m) => (m.updated || 0) > at)))) { l.metaAt = Math.max(Date.now(), at + 1); await S.save0('books', id, l, true); news++; continue; } // open, or holding notes that are not in the file yet: it stays, on every device
    if (c === 'books' && l) { for (const m of S.marksOf(id)) await S.purge('marks', m.id); await S.forget(id); } await S.remove0(c, id, at); news++;
  }
  for (const [id, b] of Object.entries(r.books || {})) {
    if (gone('books/' + id, stamp(b))) continue; const l = S.books.get(id);
    if (l) known.books[id] = b; if (!l) { if (!isDrive(b.uri)) { known.books[id] = b; continue; } const { uri, name, sha, ...rest } = b; await S.save0('books', id, { ...rest, drive: { uri, title: name, place: 'Google Drive', sha: '', saved: 0 } }, true); news++; continue; }
    let hit = false; if ((b.posAt || 0) > (l.posAt || 0) && id !== reading) { Object.assign(l, { done: false }, pickKeys(b, PLACE), { opened: Math.max(b.opened || 0, l.opened || 0) || undefined }); hit = true; } else if ((b.opened || 0) > (l.opened || 0) && id !== reading) { l.opened = b.opened; hit = true; } if ((b.metaAt || 0) > (l.metaAt || 0)) { delete l.shelf; Object.assign(l, pickKeys(b, META)); hit = true; } if (hit) { await S.save0('books', id, l, true); news++; }
  }
  for (const [id, m] of Object.entries(r.marks || {})) {
    if (gone('marks/' + id, m.updated || 0)) continue; if (!S.books.has(m.book)) { if (r.books?.[m.book] && !gone('books/' + m.book, stamp(r.books[m.book]))) known.marks[id] = m; continue; }
    const l = S.marks.get(id); if (!l || (l.updated || 0) < (m.updated || 0)) { await S.save0('marks', id, m, true); news++; }
  }
  if (r.days) { const d = days(); for (const [v, m] of Object.entries(r.days)) for (const [k, n] of Object.entries(m)) (d[v] ||= {})[k] = Math.max(d[v][k] || 0, n); put('ns-days', d); }
  if (r.read) { const l = readLog(); for (const [v, m] of Object.entries(r.read)) if (v !== device || !l[v]) l[v] = m; put('ns-read', l); }
  const f = S.marks.get('cfg-folders'); if (r.folders && r.folders.at > (f?.updated || 0)) { await S.save0('marks', 'cfg-folders', { t: 'cfg', book: '-', folders: [...(f?.folders || []).filter((x) => !isDrive(x.uri)), ...r.folders.list], updated: r.folders.at }, true); news++; }
  known.folders = r.folders || known.folders; return news;
}
export const state = { at: ls('ns-synced', 0), err: null, busy: false };
let running = null, again = false;
// brings the other devices' changes in and sends this one's out; safe to call at any time
export function sync(reading, changed) {
  if (!G.connected() || !S.booted) return Promise.resolve(false); if (running) { again = true; return running; }
  return running = (async () => {
    state.busy = true; let news = 0;
    try {
      await cache();
      for (let i = 0; i < 4; i++) {
        again = false; const files = await G.shelf.find(), seen = ls('ns-shelf', ''), sum = files.map((f) => f.md5Checksum).join(); let text = known.text;
        if (sum !== seen || !text) { text = null; for (const f of files) { const r = await G.shelf.read(f.id); if (r?.v > 1) throw { code: 'Update Nightstand: another device uses a newer version.' }; news += await merge(r, reading?.()); if (files.length === 1) text = same(r); } }
        const o = build(), mine = same(o); if (mine !== text || files.length > 1) {
          const now = await G.shelf.find(); if (now.map((f) => f.md5Checksum).join() !== sum) continue; // another device wrote meanwhile: take that in first
          const w = await G.shelf.write(files[0]?.id, mine); for (const f of files.slice(1)) await G.shelf.drop(f.id); put('ns-shelf', w.sha);
        } else put('ns-shelf', sum);
        known = { books: o.books, marks: o.marks, folders: o.folders, text: mine }; await S.putFile('library', known); if (!again) break;
      }
      state.at = Date.now(); put('ns-synced', state.at); state.err = null; return true;
    } catch (e) { state.err = e?.code || 'offline'; if (!e?.code) console.warn(e); return false; } finally { state.busy = false; running = null; changed?.(news); }
  })();
}
// a book seen on another device or before a reinstall: its place and notes come back when the same file is opened here
export async function recall(id, sha) {
  await cache(); const k = known.books[id] ? id : Object.keys(known.books).find((x) => sha && known.books[x].sha === sha && !S.books.has(x)); if (!k) return null;
  return { book: known.books[k], marks: Object.entries(known.marks).filter(([, m]) => m.book === k).map(([mid, m]) => [mid.replace(k, id), { ...m, book: id }]) };
}
export function forget() { known = null; S.dropFile('library'); for (const k of ['ns-shelf', 'ns-synced']) try { localStorage.removeItem(k); } catch { /* fine */ } state.at = 0; state.err = null; }
