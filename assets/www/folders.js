// Imported folders: which folder every book came from, so the library can be laid out by folder, a folder can be taken out again, and books can be exported.
// Each book carries { dir: { k, n, s }, dirAt }: the folder's key, its name, the subfolder. What was removed is kept as list 'dirs' in more.js, so it holds on every device.
import { S } from './store.js';
import * as More from './more.js';
import { zip, kind } from './epub.js';

export const OTHER = '-', OTHER_NAME = 'Other books';
const state = (k) => { const l = More.items('dirs'); return Object.hasOwn(l, k) ? l[k] || {} : {}; };
export const removed = (k) => !!state(k).rm;
export const skips = (k) => state(k).skip || [];
/** Was the folder or subfolder where this stands removed? */
export const gone = (d) => !!d?.k && (removed(d.k) || (!!d.s && skips(d.k).includes(d.s)));
export const stamp = (b) => Math.max(Date.now(), (b?.dirAt || 0) + 1); // later than what it replaces, even after a device whose clock runs ahead
export const add = (k) => { const s = state(k); return s.rm || s.skip?.length ? More.setItem('dirs', k, {}) : null; }; // brought in again: nothing about it counts as removed any more
const tail = (uri) => { try { return decodeURIComponent(uri).split(/[/:]/).at(-1); } catch { return ''; } };
/** Where a file of folder d stands: null when that folder or subfolder was removed. d: { k, name, uri } */
export function place(f, d) {
  const s = !f.folder || f.folder === d.name || (/^content:/.test(d.uri || '') && f.folder === tail(d.uri)) ? '' : String(f.folder).slice(0, 80);
  return removed(d.k) || (s && skips(d.k).includes(s)) ? null : { k: d.k, n: String(d.name || 'Folder').slice(0, 80), s };
}
/** Books that are here already learn which folder they came from (also those imported before folders were kept). Returns how many changed. */
export async function claim(files, d, { idFor, moved }) {
  const mv = moved(), names = new Map(), twice = new Set(); let n = 0;
  for (const f of files) { if (names.has(f.name)) twice.add(f.name); names.set(f.name, f); }
  const byId = new Map(); for (const f of files) { let id = idFor(f.uri || ''); for (let i = 0; i < 6 && !S.books.has(id) && mv[id]; i++) id = mv[id]; if (S.books.has(id)) byId.set(id, f); }
  for (const [id, b] of [...S.books]) {
    let f = byId.get(id); if (!f && !b.dir && b.size && !/^drive:/.test(d.uri || '') && /^drive:/.test(b.drive?.uri || '')) { const x = names.get(b.drive?.title); if (x && !twice.has(x.name) && x.size === b.size) f = x; } // copied into Drive meanwhile: the same name and the same size
    if (!f || (b.dir && b.dir.k !== d.k)) continue; const p = place(f, d); if (!p || (b.dir && b.dir.s === p.s && b.dir.n === p.n)) continue;
    if (S.books.get(id) !== b) continue; b.dir = p; b.dirAt = stamp(b); await S.save0('books', id, b, true); n++;
  }
  return n;
}
export const booksIn = (k, s = null) => [...S.books].filter(([, b]) => b.dir?.k === k && (s == null || b.dir.s === s));
/** Every folder with books in it, by name: { k, n, subs } */
export function present(entries) {
  const m = new Map(); for (const [, b] of entries) if (b.dir?.k) { let d = m.get(b.dir.k); if (!d) m.set(b.dir.k, d = { k: b.dir.k, n: b.dir.n || 'Folder', subs: new Set() }); d.subs.add(b.dir.s || ''); }
  return m;
}
export const sortDirs = (l) => l.sort((a, b) => a.n.localeCompare(b.n, undefined, { numeric: true }) || (a.k < b.k ? -1 : 1));

/** Press and hold (or a right click). The tap that ends it does nothing more. */
export function onHold(el, f) {
  let t = 0, fired = false, off = null; const stop = () => { clearTimeout(t); t = 0; off?.abort(); off = null; }, go = () => { stop(); if (fired) return; fired = true; navigator.vibrate?.(15); f(); };
  el.classList.add('hold');
  el.addEventListener('pointerdown', (e) => {
    stop(); fired = false; if (e.button || !e.isPrimary) return; const { clientX: x, clientY: y } = e, o = { signal: (off = new AbortController()).signal, capture: true }; t = setTimeout(go, 500);
    // on the document: the library may be drawn anew under the finger, and then this button never hears that it was let go
    document.addEventListener('pointermove', (m) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 10) stop(); }, o); for (const k of ['pointerup', 'pointercancel', 'pointerdown', 'scroll']) document.addEventListener(k, stop, o);
  });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); go(); });
  el.addEventListener('click', (e) => { if (fired) { fired = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  return el;
}

const many = (n) => `${n} ${n === 1 ? 'book' : 'books'}`, wide = 'width:100%;margin-top:10px';
/** What can be done with one folder; opened by holding its name. s: a subfolder, '' or null for the whole folder. */
export function folderSheet(c, k, s = null) {
  const { h, sheet, closeSheet, toast } = c, sub = s || null, saved = c.folders().find((f) => c.keyOf(f.uri) === k), l = booksIn(k, sub), top = l[0]?.[1].dir.n || saved?.name || 'Folder', name = sub || top;
  // drawn as a new sheet each time: Android reads the buttons of a sheet anew only then
  const draw = (kids) => sheet(name, h('p', { class: 'dim' }, `${sub ? `In “${top}”. ` : ''}${many(l.length)}.${saved?.auto ? ' New books in it come in by themselves.' : ''}`), ...kids), first = () => draw([
    saved && !sub ? h('button', { class: 'btn', style: wide, onclick: () => { closeSheet(); c.addFolder(saved.uri, saved.name); } }, 'Look for new books') : null,
    l.length ? h('button', { class: 'btn q', style: wide, onclick: () => exportBooks(c, l.map(([id]) => id), name) }, 'Export these books') : null,
    h('button', { class: 'btn q bad', style: wide, onclick: ask }, 'Remove this folder')]);
  const ask = () => {
    const notes = l.filter(([id, b]) => c.atRisk(id, b)).length, only = l.filter(([, b]) => b.drive?.off === 'app').length;
    const go = (keep) => async (e) => { if (c.busy()) return toast('Wait until the import is finished'); for (const b of e.target.parentNode.querySelectorAll('button')) b.disabled = true; e.target.textContent = 'Removing…'; try { await take(c, k, sub, keep); } catch (x) { console.warn(x); toast('Not everything could be removed. Try again'); c.done(); return; } closeSheet(); c.done(); toast(keep ? `“${name}” removed, its books stay` : `“${name}” removed`); };
    draw([h('p', {}, l.length ? `“${name}” and its ${many(l.length)} leave Nightstand on all your devices. The files in the folder itself stay where they are.` : `“${name}” leaves Nightstand. The files in it stay where they are.`),
      notes ? h('p', { class: 'bad', role: 'alert' }, `${many(notes)} ${notes === 1 ? 'has' : 'have'} notes that are NOT saved in the file. Those notes are lost.`) : null, only ? h('p', { class: 'bad', role: 'alert' }, `${many(only)} ${only === 1 ? 'is' : 'are'} kept only inside Nightstand and will be deleted.`) : null,
      h('button', { class: 'btn', style: wide, onclick: go(false) }, l.length ? `Remove folder and ${many(l.length)}` : 'Remove folder'),
      l.length ? h('button', { class: 'btn q', style: wide, onclick: go(true) }, 'Remove folder, keep the books') : null, h('button', { class: 'btn q', style: wide, onclick: first }, 'Cancel')]);
  };
  first();
}
async function take(c, k, sub, keep) {
  // first the note that it is gone, so that nothing brings it back while the books are taken out
  const ids = new Set(booksIn(k, sub).map(([id]) => id)); // named before that note is written: a sync in between takes the folder off the books that stay
  const was = new Map([...ids].map((id) => [id, c.movedTo(id)]));
  await More.setItem('dirs', k, sub ? { ...(removed(k) ? { rm: 1 } : {}), skip: [...new Set([...skips(k), sub])] } : { rm: 1 });
  if (!sub) await c.dropFolder(k);
  for (let i = 0; i < 4; i++) { // a book may be on its way into Drive and turn up under its new id
    for (const id of [...ids]) { const to = c.movedTo(id); if (to && was.has(id) && to !== was.get(id)) ids.add(to); } /* moved just now */ const l = [...new Set([...ids, ...booksIn(k, sub).map(([id]) => id)])].filter((id) => S.books.has(id) && (!keep || S.books.get(id).dir?.k === k)).map((id) => [id, S.books.get(id)]); if (!l.length) break;
    for (const [id, b] of l) if (keep) { delete b.dir; b.dirAt = stamp(b); await S.save0('books', id, b, true); } else { await c.leaveQueue(id); await S.removeBook(id); }
  }
  c.syncSoon();
}

/* ---------- export ---------- */
const clean = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').slice(0, 120).replace(/^[.\s]+|[.\s]+$/g, '') || 'Book';
const MIME = { pdf: 'application/pdf', epub: 'application/epub+zip', txt: 'text/plain' };
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
/** One file, to a place chosen by the reader. True when it was saved. */
export async function saveOne(c, blob, name, mime) {
  if (!window.Native?.saveAs) { download(blob, name); return true; }
  const key = await c.toNative(blob); await c.ask((cb) => Native.saveAs(cb, key, name, mime)); return true;
}
async function fileOf(c, id) { // the book as a file, with your marks inside it where the file can hold them
  const b = S.books.get(id), { blob, bare } = await c.bake(id), t = await kind(blob), ext = t === 'pdf' ? 'pdf' : t === 'epub' ? 'epub' : 'txt';
  return { blob, bare, mime: MIME[ext], name: clean((b.drive?.title || b.title).replace(/\.(pdf|epub|txt|md)$/i, '')) + '.' + ext };
}
export async function exportBooks(c, ids, title) {
  const { toast } = c; if (c.exporting) return toast('An export is already running'); if (!ids.length) return toast('There are no books to export');
  c.exporting = true; try { await runExport(c, ids, title); } finally { c.exporting = false; }
}
async function runExport(c, ids, title) {
  const { h, sheet, closeSheet, toast, File } = c, android = !!window.Native?.saveIn; let tree = null;
  if (ids.length > 1 && android) {
    const l = await c.ask((cb) => Native.pickOut(cb)).catch((e) => { toast(File.why(e)); return []; }); if (!l.length) return; tree = l[0].uri;
    const inside = (a, b) => { const x = decodeURIComponent(a), y = decodeURIComponent(b); const top = y.replace(/\/+$/, ''); return x === top || x.startsWith(top + (top.endsWith(':') ? '' : '/')); };
    if (c.folders().some((f) => inside(tree, f.uri))) return sheet('Choose another folder', h('p', {}, 'Nightstand imports books from this folder. Exported there, they would all come in a second time.'), h('button', { class: 'btn', style: wide, onclick: () => { closeSheet(); exportBooks(c, ids, title); } }, 'Choose another'));
  }
  const p = h('p', { role: 'status' }), bar = h('i'), bad = [], bare = [], pack = [], used = new Set(); let stop = false, n = 0, at = 0; c.awake(true);
  sheet('Exporting', p, h('div', { class: 'bar' }, bar), h('button', { class: 'btn q', style: 'width:100%;margin-top:14px', onclick: closeSheet }, 'Stop')); c.setKind('export'); c.setClose(() => { stop = true; });
  try {
    for (const id of ids) {
      if (stop) break; const b = S.books.get(id); if (!b) continue; p.textContent = `${++at} of ${ids.length}: ${b.title}`; bar.style.width = (at - 1) / ids.length * 100 + '%';
      try {
        const f = await fileOf(c, id); if (stop) break; const dirs = b.dir ? [b.dir.n, b.dir.s].filter(Boolean).map(clean) : ids.length > 1 ? [OTHER_NAME] : [];
        if (ids.length === 1) await saveOne(c, f.blob, f.name, f.mime);
        else if (android) { const key = await c.toNative(f.blob); await c.ask((cb) => Native.saveIn(cb, key, tree, JSON.stringify(dirs), f.name, f.mime)); }
        else { let path = [...dirs, f.name].join('/'); for (let i = 2; used.has(path.toLowerCase()); i++) path = [...dirs, f.name.replace(/(\.\w+)$/, ` (${i})$1`)].join('/'); used.add(path.toLowerCase()); pack.push([path, new Uint8Array(await f.blob.arrayBuffer())]); }
        n++; if (f.bare) bare.push(b.title);
      } catch (e) { if (e?.code === 'cancelled') { stop = true; break; } bad.push([b.title, File.why(e)]); if (/no room/.test(e?.code || '')) break; }
    }
    if (pack.length && !stop) download(new Blob([zip(pack)], { type: 'application/zip' }), clean(title) + '.zip'); else if (pack.length) n = 0;
  } finally { c.awake(false); if (c.kind() === 'export') { c.setClose(null); closeSheet(); } }
  if (stop && !n) return toast('Nothing was exported'); if (c.reading() || c.sheetOpen()) return toast(`${many(n)} exported`);
  sheet(stop ? 'Stopped' : 'Export finished', h('p', {}, `${many(n)} exported${bare.length < n ? ', with your highlights and notes inside' : ''}.`), bare.length ? h('p', { class: 'dim' }, `${many(bare.length)} cannot hold notes inside the file. Use “My notes as text” for those.`) : null, bad.length ? h('div', { class: 'lab' }, `${bad.length} could not be exported`) : null, ...bad.slice(0, 50).map(([t, w]) => h('div', { class: 'it' }, t, h('br'), h('small', {}, w))), h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: closeSheet }, 'Done'));
}
/** The export half of the sheet behind the Import button. */
export function exportRows(c) {
  const { h, toast, row } = c, all = [...S.books.keys()], dirs = sortDirs([...present([...S.books]).values()]);
  if (!all.length) return [h('p', { class: 'dim' }, 'There is nothing to export yet.')];
  const notes = all.filter((id) => S.marksOf(id).some((m) => m.t === 'hl' || m.t === 'note'));
  return [h('p', { class: 'dim', style: 'margin:12px 0' }, 'Books are saved as normal files, with your highlights and notes inside. To export one book, open its options in the library.'),
    row('up', 'All my books', many(all.length), () => exportBooks(c, all, 'Nightstand books')),
    ...dirs.map((d) => { const l = booksIn(d.k).map(([id]) => id); return row('folder', d.n, many(l.length), () => exportBooks(c, l, d.n)); }),
    row('note', 'My notes as text', notes.length ? `From ${many(notes.length)}` : 'No notes yet', async () => { if (c.exporting) return toast('An export is already running'); if (!notes.length) return toast('There are no notes yet'); c.exporting = true; try { await saveOne(c, new Blob([notes.map((id) => c.notesText(id)).join('\n\n\n')], { type: 'text/plain' }), 'Nightstand notes.txt', 'text/plain'); toast('Notes exported'); } catch (e) { if (e?.code !== 'cancelled') toast(c.File.why(e)); } finally { c.exporting = false; } })];
}
