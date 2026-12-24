import { S } from './store.js';
import { Extractor } from './extract.js';
import * as File from './device.js';
import { annotated, rects, strip } from './annotate.js';
import { lookup, clean } from './dict.js';
const $ = (s) => document.querySelector(s), root = document.documentElement;
const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) k === 'class' ? e.className = a[k] : k.startsWith('on') ? e[k] = a[k] : k in e && k !== 'style' ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...kids.filter((x) => x != null)); return e; };
const I = { back: 'M15 5l-7 7 7 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5', mark: 'M7 4h10v16l-5-4-5 4z', list: 'M4 6h16M4 12h16M4 18h10', aa: 'M2.5 18L8 6l5.500 12M4.500 14h7M21 18v-7M21 14.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', more: 'M12 6v.01M12 12v.01M12 18v.01', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', marker: 'M9 15l-3 5h6l1-2M9 15l7-11 5 3-7 11z', erase: 'M9 20h11M6 17l-2-2 10-10 6 6-8 8H9z', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3', x: 'M6 6l12 12M18 6L6 18' };
const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', I[n]); s.append(p); return s; };
const ib = (n, label, f, cls = '') => h('button', { class: 'ic ' + cls, 'aria-label': label, title: label, onclick: f }, icon(n));
let tt; const toast = (m) => { $('#toast').textContent = m; $('#toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('#toast').hidden = true, 3200); };

/* ---------- display settings (kept per device: a phone and a tablet want different sizes) ---------- */
const FONTS = { Literata: 'Literata,serif', Merriweather: 'Merriweather,serif', Lora: 'Lora,serif', Atkinson: '"Atkinson Hyperlegible",sans-serif', System: 'system-ui,sans-serif' };
const PAPERS = { paper: ['Paper', '#eceae4', '#1d1c1a'], white: ['White', '#fff', '#141414'], sepia: ['Sepia', '#f1e4c8', '#46351f'], night: ['Night', '#1b1c1e', '#c9c6bf'], black: ['Black', '#000', '#b3b0a9'] };
let P = { paper: matchMedia('(prefers-color-scheme:dark)').matches ? 'night' : 'paper', font: 'Literata', size: 19, lh: 1.6, m: 26, just: true, dim: 0, warm: 0 };
try { P = { ...P, ...JSON.parse(localStorage.getItem('ns-display') || '{}') }; } catch { /* defaults */ }
function display() {
  root.dataset.paper = P.paper; const s = root.style;
  s.setProperty('--fs', P.size + 'px'); s.setProperty('--lh', P.lh); s.setProperty('--ff', FONTS[P.font]); s.setProperty('--m', P.m + 'px');
  $('#flow').classList.toggle('just', P.just); $('#dark').style.opacity = P.dim * .7; $('#warm').style.opacity = P.warm * .55;
  Native.bars(PAPERS[P.paper][1].length === 4 ? '#' + [...PAPERS[P.paper][1].slice(1)].map((c) => c + c).join('') : PAPERS[P.paper][1], P.paper === 'night' || P.paper === 'black');
  try { localStorage.setItem('ns-display', JSON.stringify(P)); } catch { /* not kept */ }
}

/* ---------- sheets ---------- */
let onClose = null;
let opened = 0;
function sheet(title, ...kids) { closeSheet(); opened = Date.now(); $('#sheet').replaceChildren(h('div', { class: 'row' }, h('h2', { class: 'grow' }, title), ib('x', 'Close', closeSheet)), ...kids.filter(Boolean)); $('#sheet').hidden = $('#back').hidden = false; $('#sheet').scrollTop = 0; }
function closeSheet() { const f = onClose; onClose = null; $('#sheet').hidden = $('#back').hidden = true; f?.(); }
$('#back').onclick = () => { if (Date.now() - opened > 450) closeSheet(); }; // not the tap that opened it
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

function aaSheet() {
  const upd = (k, v, lay) => { P[k] = v; display(); if (lay) relayout(); };
  const chips = (k, opts, lay = true) => h('div', { class: 'wrap' }, ...opts.map(([v, l, st]) => h('button', { class: 'chip' + (P[k] === v ? ' on' : ''), style: st || '', onclick: (e) => { [...e.target.parentNode.children].forEach((c) => c.classList.toggle('on', c === e.target)); upd(k, v, lay); } }, l)));
  const lab = (t) => h('div', { class: 'lab' }, t), size = h('b', { style: 'min-width:3em;text-align:center' }, P.size + '');
  const step = (d) => { P.size = Math.max(13, Math.min(38, P.size + d)); size.textContent = P.size; upd('size', P.size, true); };
  const range = (k, l) => h('input', { type: 'range', min: 0, max: 1, step: .02, value: P[k], 'aria-label': l, oninput: (e) => upd(k, +e.target.value) });
  sheet('Display', lab('Page colour'),
    h('div', { class: 'sw' }, ...Object.entries(PAPERS).map(([k, [l, b, c]]) => h('button', { class: P.paper === k ? 'on' : '', style: `background:${b};color:${c}`, onclick: (e) => { [...e.target.parentNode.children].forEach((x) => x.classList.toggle('on', x === e.target)); upd('paper', k); } }, l))),
    lab('Dim the screen'), range('dim', 'Dim'), lab('Warm light'), range('warm', 'Warmth'),
    lab('Text size'), h('div', { class: 'row' }, h('button', { class: 'chip grow', 'aria-label': 'Smaller text', onclick: () => step(-1) }, 'A−'), size, h('button', { class: 'chip grow', 'aria-label': 'Larger text', style: 'font-size:21px', onclick: () => step(1) }, 'A+')),
    lab('Font'), chips('font', Object.keys(FONTS).map((f) => [f, f, `font-family:${FONTS[f]}`])),
    lab('Line spacing'), chips('lh', [[1.4, 'Tight'], [1.6, 'Normal'], [1.85, 'Loose']]),
    lab('Margins'), chips('m', [[16, 'Narrow'], [26, 'Normal'], [42, 'Wide']]),
    lab('Edges'), chips('just', [[true, 'Justified'], [false, 'Ragged right']]));
}

/* ---------- PDF engine ---------- */
let lib = null;
const engine = async () => { if (!lib) { lib = await import('./pdf.min.js'); lib.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.js', import.meta.url).href; } return lib; };
const PW = new Set(); // passwords typed since the app started, never stored
async function openPdf(blob) {
  const L = await engine(), task = L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false });
  let tried = 0; const known = [...PW];
  task.onPassword = (set, why) => {
    if (tried < known.length) return set(known[tried++]);
    const i = h('input', { type: 'password', 'aria-label': 'PDF password', autocomplete: 'off' }); let ok = false;
    sheet(why === 2 ? 'Wrong password, try again' : 'This PDF is locked', h('p', { class: 'dim' }, 'Enter its password. It is used once and not saved.'), i, h('button', { class: 'btn', style: 'margin-top:14px;width:100%', onclick: () => { ok = true; closeSheet(); PW.add(i.value); set(i.value); } }, 'Open'));
    onClose = () => { if (!ok) task.destroy(); }; i.focus();
  };
  return task.promise;
}

/* ---------- library ---------- */
const covers = new Map();
async function cover(id, box) {
  const b = S.books.get(id); box.replaceChildren(h('span', {}, b.title));
  if (!covers.has(id)) covers.set(id, (async () => { const f = await S.getFile('cover:' + id); return f ? URL.createObjectURL(f) : null; })());
  const u = await covers.get(id); if (u) box.replaceChildren(h('img', { src: u, alt: '' })); else covers.delete(id);
}
async function makeCover(id, pdf) {
  const pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 360 / v0.width }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
  await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
  const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', .82)); await S.putFile('cover:' + id, bl); covers.delete(id);
}
const pctOf = (b) => b.done ? 100 : Math.floor((b.pct || 0) * 100);
function library() {
  const st = { connecting: 'Connecting…', synced: 'Synced', local: File.web ? (File.cloud.connected() ? 'Synced' : 'Not connected') : 'On this phone', offline: 'Offline, will sync later', full: 'Cloud notes full' };
  const left = [...S.books.values()].filter((b) => unsaved(b) && !b.drive.off).length, cut = File.web && File.cloud.linked() && !File.cloud.connected() && navigator.onLine !== false; $('#sync').onclick = cut ? () => File.cloud.connect() : null; $('#sync').style.textDecoration = cut ? 'underline' : '';
  $('#sync').textContent = cut ? (left ? `Tap to sync ${left}` : 'Tap to reconnect') : navigator.onLine === false ? 'Offline' : left && !saving.size ? `${left} waiting to sync` : saving.size ? 'Saving…' : S.uploading.size ? 'Uploading…' : st[S.state];
  const list = [...S.books].sort((a, b) => (b[1].opened || b[1].added) - (a[1].opened || a[1].added));
  $('#empty').hidden = list.length > 0 || S.state === 'connecting';
  const first = list.find(([, b]) => b.opened); $('#now').hidden = !first;
  if (first) {
    const [id, b] = first, cv = h('div', { class: 'cv' }), bar = h('i'); bar.style.width = pctOf(b) + '%';
    $('#now').replaceChildren(cv, h('span', {}, h('span', { class: 'dim' }, 'Continue reading'), h('b', {}, b.title), h('div', { class: 'bar' }, bar), h('span', { class: 'dim' }, `${pctOf(b)}%, page ${b.pos?.p || 1} of ${b.pages}`)));
    $('#now').onclick = () => openBook(id); cover(id, cv);
  }
  $('#grid').replaceChildren(...list.map(([id, b]) => {
    const cv = h('div', { class: 'cv' }); cover(id, cv);
    const note = saving.has(id) ? 'Saving…' : unsaved(b) ? 'Waiting to sync' : S.uploading.has(id) ? 'Uploading…' : b.err || (b.noCloud ? 'Device only' : b.opened ? pctOf(b) + '%' : 'New');
    return h('div', { class: 'bk' }, h('button', { class: 'open', onclick: () => openBook(id) }, cv, h('b', {}, b.title)), h('div', { class: 'ft' }, h('span', {}, note), ib('more', 'Options for ' + b.title, () => bookSheet(id))));
  }));
}
function bookSheet(id) {
  const b = S.books.get(id), t = h('input', { value: b.title, 'aria-label': 'Title' });
  const del = h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => {
    if (!del.dataset.sure) { del.dataset.sure = 1; del.classList.add('bad'); del.textContent = b.drive ? 'Tap again: removes it from the app. The PDF itself stays.' : 'Tap again: deletes the PDF and its notes for good'; return; }
    onClose = null; closeSheet(); S.removeBook(id).then(library); } }, b.drive ? 'Remove from library' : 'Delete book');
  sheet('Book', h('div', { class: 'lab' }, 'Title'), t, h('p', { class: 'dim' }, `${b.pages} pages, ${(b.size / 1048576).toFixed(1)} MB. ${b.drive ? driveNote(b) : b.noCloud || b.err || (b.asset ? 'File is in your cloud library.' : 'File is on this device only so far.')}`),
    b.drive?.off && S.marksOf(id).length ? h('button', { class: 'btn', style: 'width:100%', onclick: () => { closeSheet(); saveDrive(id, true); } }, 'Save in the PDF now') : b.drive && unsaved(b) ? h('button', { class: 'btn', style: 'width:100%', onclick: () => { closeSheet(); saveDrive(id, true); } }, 'Save in the PDF now') : null, del);
  onClose = () => { const v = t.value.trim(); if (v && v !== b.title) { b.title = v; S.save('books', id, b); library(); } };
}
$('#add').onclick = () => fileSheet();
/* ---------- files on the phone, Drive and OneDrive ---------- */
const saving = new Set(), unsaved = (b) => !!b.drive && (b.chg || 0) > (b.drive.saved || 0);
const driveNote = (b) => `From ${b.drive.place}. ` + (b.drive.off ? File.why({ code: b.drive.off }) + ' Your notes are kept in the app.' : unsaved(b) ? 'Your latest changes are not in the PDF yet.' : 'Your changes are saved inside this PDF.');
const folders = () => S.marks.get('cfg-folders')?.folders || [], setFolders = (f) => S.save('marks', 'cfg-folders', { t: 'cfg', book: '-', folders: f });
const idFor = (uri) => { let a = 5381, b = 52711; for (let i = 0; i < uri.length; i++) { const c = uri.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; } return 'n-' + a.toString(36) + b.toString(36); };
let fRunN = 0;
const connectButton = () => h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: () => File.cloud.connect() }, 'Connect Google Drive');
// website: tick the Drive folders to show
function foldersSheet(path = [], q = '', sel = new Map(folders().map((f) => [f.uri, f.name]))) {
  const st = h('p', { class: 'dim', role: 'status' }, 'Loading your folders…'), out = h('div'), run = ++fRunN, save = h('button', { class: 'btn', style: 'width:100%;margin-top:14px;position:sticky;bottom:0' });
  const count = () => { save.textContent = sel.size ? `Show ${sel.size === 1 ? 'this folder' : `these ${sel.size} folders`}` : 'Tick at least one folder'; save.disabled = !sel.size; save.style.opacity = sel.size ? 1 : .5; }; count();
  save.onclick = async () => { await setFolders([...sel].map(([uri, name]) => ({ uri, name }))); fileSheet(); };
  sheet('Choose your folders', h('p', { class: 'dim', style: 'margin:6px 0 0' }, 'Only the folders you tick will show.'), h('input', { type: 'search', placeholder: 'Find a folder', value: q, enterKeyHint: 'search', 'aria-label': 'Find a folder', style: 'margin-top:12px', onkeydown: (e) => { if (e.key === 'Enter') foldersSheet([], e.target.value.trim(), sel); } }), path.length ? h('button', { class: 'it', onclick: () => foldersSheet(path.slice(0, -1), '', sel) }, '← ' + path.at(-1).name) : null, st, out, save);
  File.cloud.folders({ parent: path.at(-1)?.id, q }).then((l) => { if (run !== fRunN) return; st.textContent = l.length ? '' : 'No folders here.'; out.append(...l.map((f) => { const c = h('input', { type: 'checkbox', checked: sel.has(f.uri), style: 'width:24px;height:24px;min-height:0;flex:none;accent-color:var(--acc)', onchange: () => { c.checked ? sel.set(f.uri, f.name) : sel.delete(f.uri); count(); } }); return h('div', { class: 'row it', style: 'display:flex;padding:4px 0' }, h('label', { class: 'row grow', style: 'min-height:48px' }, c, f.name), h('button', { class: 'ic', 'aria-label': 'Open ' + f.name, onclick: () => foldersSheet([...path, f], '', sel) }, '›')); })); }, (e) => { if (run === fRunN) st.textContent = File.why(e); });
}
function fileSheet(at = null, q = '') {
  if (File.web) {
    if (!File.cloud.ready()) return sheet('Almost ready', h('p', {}, 'This website still needs its Google Drive key before it can open your PDFs.'));
    if (!File.cloud.connected()) return sheet('Google Drive', h('p', {}, File.cloud.linked() ? 'Your Drive sign-in has run out. Books you have already opened still work, and waiting changes go out after you connect.' : 'Connect your Drive to open PDFs from it. Your highlights and notes are saved inside the same PDFs.'), connectButton());
    if (!folders().length) return foldersSheet();
  }
  const fs = folders(), run = ++fRunN, st = h('p', { class: 'dim', role: 'status' }), out = h('div'), all = [];
  const box = h('input', { type: 'search', placeholder: 'Search your folders', value: q, 'aria-label': 'Search your folders', style: 'margin-top:12px', oninput: () => draw() });
  const draw = () => { const t = box.value.trim().toLowerCase(), l = all.filter((f) => (f.name || '').toLowerCase().includes(t)).sort((x, y) => y.mod - x.mod); out.replaceChildren(...l.slice(0, 200).map((f) => h('button', { class: 'it', onclick: () => { closeSheet(); openFile(f); } }, h('span', { class: 'row' }, h('span', { class: 'grow' }, f.name), h('small', {}, f.size ? (f.size / 1048576).toFixed(1) + ' MB' : ''))))); if (fs.length && !l.length && !st.textContent) out.append(h('p', { class: 'dim' }, 'No PDFs here.')); };
  sheet('Open PDF', File.web ? null : h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: async () => { const l = await File.pick(false).catch((e) => { toast(File.why(e)); return []; }); if (!l.length) return; closeSheet(); if (l.length === 1) return openFile(l[0]); for (const f of l) await openFile(f, true); library(); } }, 'Choose from Drive, OneDrive or phone'),
    fs.length ? box : null, fs.length ? h('div', { class: 'wrap', style: 'margin-top:12px' }, h('button', { class: 'chip' + (at ? '' : ' on'), onclick: () => fileSheet() }, 'All'), ...fs.map((f) => h('button', { class: 'chip' + (at === f.uri ? ' on' : ''), onclick: () => fileSheet(f.uri) }, f.name))) : null, st, out,
    h('div', { class: 'wrap', style: 'margin-top:14px' }, File.web ? h('button', { class: 'chip', onclick: () => foldersSheet() }, 'Change folders') : h('button', { class: 'chip', onclick: async () => { const l = await File.pick(true).catch((e) => { toast(File.why(e)); return []; }); if (!l.length) return; await setFolders([...folders().filter((f) => f.uri !== l[0].uri), { uri: l[0].uri, name: l[0].name }]); fileSheet(l[0].uri); } }, 'Add a folder'), at && !File.web ? h('button', { class: 'chip', onclick: async () => { await setFolders(folders().filter((f) => f.uri !== at)); fileSheet(); } }, 'Stop showing this folder') : null));
  (async () => { if (fs.length) st.textContent = 'Reading your folders…'; let bad = ''; for (const f of fs) { if (at && f.uri !== at) continue; try { all.push(...await File.list(f.uri)); } catch (e) { bad = `${f.name}: ${File.why(e)}`; } if (run !== fRunN) return; } st.textContent = bad; draw(); })();
}
// brings a file in (or refreshes it): cleans out marks saved inside it and merges them with the ones held here
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), mem = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };
async function refresh(id, uri, quick) {
  if (quick) { const m = await File.info(uri), k = S.books.get(id); if (k && !m.gone && m.mod && m.mod === k.drive.mod) return null; }
  const m0 = await File.info(uri), r = await File.read(uri), b = S.books.get(id); if (b && b.drive.sha === r.sha && await S.getFile(id)) { if (b.drive.mod !== m0.mod) { b.drive.mod = m0.mod; await S.save0('books', id, b); } return null; }
  let s; try { s = await strip(r.blob); } catch { s = { blob: r.blob, marks: null }; }
  await S.putFile(id, s.blob);
  if (s.marks) {
    const inside = new Map(s.marks.list.map(({ id: k, ...m }) => [k.replace('@', id), { ...m, book: id }])), since = b?.drive.saved || 0;
    if (b && (s.marks.at || 0) > since) for (const m of S.marksOf(id)) if (!inside.has(m.id) && (m.updated || 0) <= since) await S.remove0('marks', m.id); // removed on another device
    for (const [k, m] of inside) { const o = S.marks.get(k); if (!o || (o.updated || 0) < (m.updated || 0)) await S.save0('marks', k, m, true); }
  }
  if (b) { b.drive.sha = r.sha; b.drive.mod = m0.mod; if ((s.marks?.at || 0) < (b.drive.saved || 0) && S.marksOf(id).length) b.chg = Date.now(); b.size = s.blob.size; await S.save0('books', id, b); }
  return { ...r, ...s };
}
async function slides(pdf) { const v = (await pdf.getPage(Math.min(2, pdf.numPages))).getViewport({ scale: 1 }); return v.width > v.height * 1.05; }
async function openFile(f, quiet) {
  const id = idFor(f.uri); if (R.id) closeBook(); if (S.books.has(id)) { const b = S.books.get(id), m = await File.info(f.uri).catch(() => ({})); if (m.write) { delete b.drive.off; if (S.marksOf(id).length && !b.drive.saved) b.chg = Date.now(); } return quiet ? null : openBook(id); }
  toast('Opening ' + f.name);
  try {
    const m = await File.info(f.uri), r = await refresh(id, f.uri), twin = [...S.books].find(([k, o]) => k !== id && o.drive?.sha === r.sha);
    if (twin && !(m.write && twin[1].drive.off)) { await S.dropFile(id); for (const x of S.marksOf(id)) await S.remove0('marks', x.id); return quiet ? null : openBook(twin[0]); } // the same file, already here
    const pdf = await openPdf(r.blob); await makeCover(id, pdf).catch(() => {});
    await S.save0('books', id, { title: f.name.replace(/\.pdf$/i, ''), pages: pdf.numPages, size: r.blob.size, added: Date.now(), pct: r.marks?.pct || 0, pos: r.marks?.pos || { p: 1, o: 0 }, mode: await slides(pdf) ? 'page' : 'book', drive: { uri: f.uri, title: f.name, place: m.place, sha: r.sha, mod: m.mod, saved: Date.now(), ...(m.write ? {} : { off: 'readonly' }) } });
    pdf.destroy(); if (twin) await adopt(twin[0], id); if (!quiet) openBook(id);
  } catch (e) { console.error(e); sheet('Could not open this PDF', h('p', {}, e?.name === 'InvalidPDFException' ? 'This file is not a readable PDF.' : File.why(e)), h('button', { class: 'btn', onclick: () => fileSheet() }, 'Choose another')); }
}
// the same PDF picked again with permission to edit: move its marks over from the read-only copy
async function adopt(from, to) {
  const o = S.books.get(from), n = S.books.get(to); for (const { id: k, ...m } of S.marksOf(from)) await S.save0('marks', k.includes(from) ? k.replace(from, to) : S.id(), { ...m, book: to });
  Object.assign(n, { title: o.title, pos: o.pos, pct: o.pct, opened: o.opened, mode: o.mode }); if (S.marksOf(to).length) n.chg = Date.now() + 1; await S.save0('books', to, n);
  for (const m of S.marksOf(from)) await S.remove0('marks', m.id); await S.remove0('books', from); await S.dropFile(from); await S.dropFile('cover:' + from);
}
function readOnlySheet(id) {
  const b = S.books.get(id); sheet('This copy is read-only', h('p', {}, 'Android opened this PDF for reading only. That happens with files picked from “Recent” or sent by another app. Your marks are kept in the app, but not inside the PDF.'), h('p', { class: 'dim' }, `To save inside it, choose “${b.drive.title}” again from its own folder, such as Downloads, or from Google Drive.`),
    h('button', { class: 'btn', style: 'width:100%', onclick: async () => { const l = await File.pick(false).catch(() => []); if (l.length) { closeSheet(); openFile(l[0]); } } }, 'Choose it again'), h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: closeSheet }, 'Keep reading'));
}
window.__view = (f) => { if (!f.gone) openFile(f); };
async function saveDrive(id, loud, again) {
  const b = S.books.get(id); if (!b?.drive || (saving.has(id) && !again)) return; if (b.drive.off === 'readonly') { if (loud) readOnlySheet(id); return; } saving.add(id); if (!R.id) library(); const at = Date.now(); let pdf = null;
  try {
    const all = S.marksOf(id), base = await S.file(id); pdf = await openPdf(base);
    const keep = { v: 1, at, pos: b.pos, pct: b.pct, list: all.map(({ book, ...m }) => ({ ...m, id: m.id.replace(id, '@') })) };
    const out = await annotated(base, pdf, new Extractor(pdf, lib), all.filter((m) => m.t === 'hl' || m.t === 'note' || (m.t === 'ink' && m.s?.length)), keep);
    const r = await File.write(b.drive.uri, out, b.drive.sha), n = S.books.get(id); if (n) { const { off, ...d } = n.drive; n.drive = { ...d, sha: r.sha, mod: r.mod, saved: at }; await S.save0('books', id, n); }
    if (!document.hidden) toast('Saved in the PDF');
  } catch (e) {
    pdf?.destroy(); pdf = null;
    if (e?.code === 'changed' && !again) { try { await refresh(id, b.drive.uri); } catch { /* the retry reports it */ } return saveDrive(id, loud, true); }
    console.warn(e); if (['readonly', 'signed', 'locked'].includes(e?.code)) { b.drive.off = e.code; S.save0('books', id, b); }
    loud ? sheet('Not saved in the PDF', h('p', {}, File.why(e)), h('p', { class: 'dim' }, 'Your notes are safe in the app.')) : toast(['signed', 'locked'].includes(e?.code) ? File.why(e) + ' Your notes are kept in the app.' : 'Saved on this device. It will go into the PDF when the file can be reached.');
  }
  pdf?.destroy(); saving.delete(id); if (!R.id) library(); const z = S.books.get(id);
  if (z && z.drive.saved === at && unsaved(z) && R.id !== id) return saveDrive(id); // marked again while it was saving
}
{ // any change to a highlight, note or drawing marks the book as needing a Drive save
  const touch = (m) => { const b = m && m.t !== 'bm' && S.books.get(m.book); if (b?.drive) { if (b.drive.off === 'readonly' && !b.drive.told) { b.drive.told = 1; setTimeout(() => { if (R.id === m.book && $('#sheet').hidden) readOnlySheet(m.book); }, 700); } b.chg = Date.now(); S.save('books', m.book, b); } }, sv = S.save.bind(S), rm = S.remove.bind(S); S.save0 = sv; S.remove0 = rm;
  S.save = (c, id, d) => { const r = sv(c, id, d); if (c === 'marks') touch(d); return r; };
  S.remove = (c, id) => { const m = c === 'marks' && S.marks.get(id), r = rm(c, id); touch(m); return r; };
}
S.onchange = (c) => { if (!R.id) library(); else if (c === 'marks') { paintMarks(); ribbon(); if (R.mode === 'page') drawInk(); } };

/* ---------- reader ---------- */
const R = { id: null };
const key = (p, o) => p * 1e6 + o, book = $('#book'), flow = $('#flow');
const wait = (m) => { $('#wait').hidden = !m; if (m) $('#wait').replaceChildren(m); };
async function openBook(id) {
  if (R.id) return; const b = S.books.get(id); if (!b) return;
  Object.assign(R, { id, mode: b.mode || 'book', pos: { ...(b.pos || { p: 1, o: 0 }) }, k: -1, page: 0, pages: 1, undo: [], tool: null, toc: [], z: 1 });
  $('#rd').hidden = false; $('#lib').hidden = true; $('#rd').classList.add('clean'); wait(saving.has(id) ? 'Finishing the last save…' : 'Opening…'); flow.replaceChildren(); $('#fl').textContent = $('#fr').textContent = '';
  try { localStorage.setItem('ns-last', id); } catch { /* fine */ }
  if (location.hash !== '#reading') location.hash = 'reading';
  chrome();
  try {
    for (let i = 0; saving.has(id) && i < 300; i++) await sleep(100); if (R.id !== id) return;
    const u = b.drive?.uri, have = !!(u && await S.getFile(id)); if (u) await (have ? Promise.race([refresh(id, u, true), sleep(12000).then(() => { throw { code: 'read' }; })]) : refresh(id, u)).catch(async (e) => { if (!await S.getFile(id)) throw new Error(File.why(e)); toast('Showing the last copy. The original could not be reached.'); }); if (R.id !== id) return;
    if (b.pos) R.pos = { ...b.pos }; const f = await S.file(id), pdf = await openPdf(f); if (R.id !== id) return pdf.destroy();
    R.pdf = pdf; R.x = new Extractor(pdf, lib); R.N = pdf.numPages; R.pos.p = Math.min(R.pos.p, R.N); $('#scrub').max = R.N;
    if (!await S.getFile('cover:' + id)) makeCover(id, pdf).catch(() => {});
    b.opened = Date.now(); S.save('books', id, b); outline(id);
    await setMode(R.mode); mem('ns-open', '1');
    let seen; try { seen = localStorage.getItem('ns-tip'); localStorage.setItem('ns-tip', 1); } catch { seen = 1; }
    if (!seen) toast('Tap the right or left edge to turn the page, the middle for the menu');
  } catch (e) { if (R.id === id) { wait(h('div', {}, h('p', {}, e?.name ? (e.name === 'Error' ? e.message : 'This PDF could not be opened.') : 'This PDF could not be opened.'), h('button', { class: 'btn', onclick: closeBook }, 'Back to library'))); console.error(e); } }
}
function closeBook() {
  if (!R.id) return; mem('ns-open', ''); const was = R.id; savePos(true); clearSel(); closeSheet(); setTool(null); R.pdf?.destroy(); urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  hideDef(); R.id = R.pdf = R.x = R.sec = null; $('#rd').hidden = true; $('#lib').hidden = false; wait(''); flow.replaceChildren(); library();
  if (location.hash === '#reading') history.back();
  if (S.books.get(was) && unsaved(S.books.get(was)) && !S.books.get(was).drive.off) saveDrive(was);
}
addEventListener('hashchange', () => { if (location.hash !== '#reading' && R.id) closeBook(); });
async function outline(id) {
  const o = await R.pdf.getOutline().catch(() => null); if (!o) return; const out = [], pdf = R.pdf;
  const walk = async (items, d) => { for (const it of items) { if (out.length > 400) return; try { let t = it.dest; if (typeof t === 'string') t = await pdf.getDestination(t); if (t) out.push({ t: it.title, d, p: (typeof t[0] === 'number' ? t[0] : await pdf.getPageIndex(t[0])) + 1 }); } catch { /* broken entry */ } if (d < 2 && it.items?.length) await walk(it.items, d + 1); } };
  await walk(o, 0); if (R.id === id) { R.toc = out; status(); }
}

async function setMode(m) {
  R.mode = m; clearSel(); setTool(null); book.hidden = m !== 'book'; $('#orig').hidden = m !== 'page';
  document.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('on', x.dataset.m === m)); chrome();
  const b = S.books.get(R.id); if (b && b.mode !== m) b.mode = m;
  await go(R.pos.p, R.pos.o);
}
$('#mode').onclick = (e) => { const m = e.target.dataset.m; if (m && m !== R.mode) setMode(m); };
async function go(p, o = 0) {
  R.pos = { p: Math.max(1, Math.min(R.N, p)), o };
  if (R.mode === 'page') return showPage();
  const k = R.x.secOf(R.pos.p); if (k !== R.k) await loadSec(k); if (R.k !== k) return;
  place();
}

/* book view: CSS columns, one screen per page */
const urls = []; let secRun = 0;
async function loadSec(k, at) {
  const run = ++secRun, id = R.id, slow = setTimeout(() => wait('Laying out pages…'), 120);
  let s; try { s = await R.x.section(k); } finally { clearTimeout(slow); }
  if (run !== secRun || R.id !== id) return;
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u)); R.k = k; R.sec = s; R.spans = []; R.figs = [];
  let first = true;
  flow.replaceChildren(...s.blocks.map((b) => {
    if (b.fig) {
      const w = b.x1 - b.x0, ht = b.y1 - b.y0, im = h('img', { alt: 'Figure from page ' + b.p, width: Math.round(w * 2), height: Math.round(ht * 2) }); im.style.aspectRatio = `${w}/${ht}`; im.style.height = 'auto'; im.style.width = `min(100%, calc((var(--ph) - 60px) * ${w / ht}))`;
      const f = h('figure', {}, im); f._pos = [b.p, b.o, 0]; f._b = b; R.spans.push(f); R.figs.push(f); return f;
    }
    const tag = b.type === 'li' ? 'div' : b.type === 'sm' ? 'p' : b.type, e = h(tag, { class: b.type === 'li' ? 'li' : b.type === 'sm' ? 'sm' : first ? 'first' : '' }); first = false;
    for (const r of b.runs) { const sp = h('span', {}, r.t); sp._t = r.t; sp._pos = [r.p, r.o, r.t.length]; R.spans.push(sp); e.append(sp); }
    return e;
  }));
  if (!s.blocks.length) flow.append(h('p', { class: 'first dim' }, 'These pages are blank.'));
  paintMarks(); await document.fonts.load(`${P.size}px ${FONTS[P.font]}`).catch(() => {}); measure(); wait('');
  if (at === 'end') turnTo(R.pages - 1, false); else if (at === 'start') turnTo(0, false);
  figures(run); setTimeout(() => { if (run === secRun && R.x && k + 1 < R.x.count) R.x.section(k + 1).catch(() => {}); }, 400);
}
function measure() {
  const W = book.clientWidth, H = book.clientHeight; if (!W) return; const two = W > 900 && W > H, m = P.m + (two ? 24 : Math.max(0, (W - 720) / 2));
  flow.style.setProperty('--m', m + 'px'); flow.style.setProperty('--cw', (two ? (W - 4 * m) / 2 : W - 2 * m) + 'px'); root.style.setProperty('--ph', H + 'px');
  $('#end').style.left = 0; book.scrollLeft = 0; const last = flow.lastElementChild; let r = 0; if (last) for (const c of last.getClientRects()) r = Math.max(r, c.right);
  R.W = W; R.pages = Math.max(1, Math.ceil((r - book.getBoundingClientRect().left - 2) / W)); $('#end').style.left = R.pages * W - 1 + 'px';
}
const rectOf = (e) => e.getClientRects()[0] || e.getBoundingClientRect();
function place() { // show the screen that holds R.pos
  const k = key(R.pos.p, R.pos.o); let hit = R.spans.find((s) => key(s._pos[0], s._pos[1] + Math.max(1, s._pos[2])) > k) || R.spans[R.spans.length - 1]; const keep = { ...R.pos };
  if (!hit) return turnTo(0, false);
  let left = rectOf(hit).left; const off = k - key(hit._pos[0], hit._pos[1]);
  if (off > 0 && hit._t && hit.firstChild) { const [n, i] = nodeAt(hit, off), r = document.createRange(); r.setStart(n, i); r.setEnd(n, Math.min(n.length, i + 1)); left = r.getClientRects()[0]?.left ?? left; }
  turnTo(Math.floor((left - book.getBoundingClientRect().left + book.scrollLeft + 1) / R.W), false); R.pos = keep; status();
}
let snapping = 0;
function turnTo(n, smooth) {
  R.page = Math.max(0, Math.min(R.pages - 1, n)); snapping = Date.now() + (smooth ? 420 : 60);
  book.scrollTo({ left: R.page * R.W, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' });
  // first text on this screen is the reading position
  const L = book.getBoundingClientRect().left - book.scrollLeft + R.page * R.W; let a = 0, b = R.spans.length - 1;
  while (a < b) { const m = (a + b) >> 1, rs = R.spans[m].getClientRects(); (rs.length ? rs[rs.length - 1].right : 0) > L + 1 ? b = m : a = m + 1; }
  const s = R.spans[a]; if (s) { const c = s.getClientRects(); let o = s._pos[1]; if (s._t && c.length > 1 && c[0].left < L) { let w0 = 0, w = 0; for (const q of c) { w += q.width; if (q.left < L) w0 += q.width; } o += Math.ceil(s._pos[2] * w0 / w); } R.pos = { p: s._pos[0], o }; }
  status(); savePos();
}
let sT; book.addEventListener('scroll', () => { if (Date.now() < snapping || drag) return; clearTimeout(sT); sT = setTimeout(() => { if (!drag && R.id && R.W) book.scrollLeft = R.page * R.W; }, 120); });
async function turn(d) {
  if (!R.x || !$('#wait').hidden) return; $('#rd').classList.add('clean');
  if (R.mode === 'page') { const p = R.pos.p + d; if (p >= 1 && p <= R.N) { R.pos = { p, o: 0 }; await showPage(); } return; }
  const n = R.page + d; if (n >= 0 && n < R.pages) return turnTo(n, true);
  const k = R.k + d; if (k < 0) return; if (k >= R.x.count) { const b = S.books.get(R.id); b.done = true; savePos(true); return toast('You have reached the end'); }
  await loadSec(k, d > 0 ? 'start' : 'end').catch(() => { wait(''); toast('Those pages could not be read. Try Original page.'); });
}
function relayout() { if (!R.id || !R.x || R.mode !== 'book' || !R.sec) return; document.fonts.load(`${P.size}px ${FONTS[P.font]}`).catch(() => {}).then(() => { const k = { ...R.pos }; measure(); R.pos = k; place(); }); }
let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (!R.id || !R.x) return; if (/TEXTAREA|INPUT/.test(document.activeElement?.tagName)) return; R.mode === 'book' ? relayout() : showPage(); }, 160); });
async function figures(run) {
  for (const f of [...R.figs]) {
    const b = f._b; try {
      const pg = await R.pdf.getPage(b.p); if (run !== secRun) return;
      const sc = Math.min(4, Math.max(1.5, R.W * Math.min(2.5, devicePixelRatio || 1) / (b.x1 - b.x0))), c = document.createElement('canvas'); c.width = (b.x1 - b.x0) * sc; c.height = (b.y1 - b.y0) * sc;
      await pg.render({ canvasContext: c.getContext('2d'), viewport: pg.getViewport({ scale: sc, offsetX: -b.x0 * sc, offsetY: -b.y0 * sc }) }).promise;
      const bl = await new Promise((r) => c.toBlob(r, 'image/png')); if (run !== secRun) return; const u = URL.createObjectURL(bl); urls.push(u); f.firstChild.src = u;
    } catch { if (run !== secRun) return; }
  }
}

/* footer, slider, saving the place */
function chapter() { const i = R.toc.findLastIndex((t) => t.p <= R.pos.p); return i < 0 ? null : { t: R.toc[i].t, end: R.toc.find((t) => t.p > R.pos.p)?.p || R.N + 1 }; }
function frac() { if (R.mode === 'page') return (R.pos.p - 1) / Math.max(1, R.N - 1); const span = R.sec ? R.sec.b - R.sec.a + 1 : 1; return R.sec ? Math.min(1, (R.sec.a - 1 + (R.page + (R.k === R.x.count - 1 && R.page === R.pages - 1 ? 1 : 0)) / R.pages * span) / R.N) : 0; }
function status() {
  if (!R.x) return; const f = frac(), c = chapter(); let l = `Page ${R.pos.p} of ${R.N}`;
  if (R.mode === 'book' && c && R.sec?.chars > 200) { const m = Math.max(1, Math.round((c.end - 1 - f * R.N) * R.sec.chars / 5.7 / 230)); if (m < 400) l = `${m} min left in chapter`; }
  $('#fl').textContent = l; $('#fr').textContent = Math.round(f * 100) + '%';
  $('#bl').textContent = `Page ${R.pos.p} of ${R.N}`; $('#br').textContent = Math.round(f * 100) + '%'; $('#scrub').value = R.pos.p; ribbon();
}
$('#scrub').oninput = (e) => { $('#bl').textContent = `Page ${e.target.value} of ${R.N}`; }; $('#scrub').onchange = (e) => jump(+e.target.value);
const jump = (p, o = 0) => go(p, o).catch(() => { wait(''); toast('That page could not be opened'); });
let pT; function savePos(now) {
  clearTimeout(pT); const f = () => { const b = S.books.get(R.id); if (!b || !R.x) return; const n = frac(); if (b.pos?.p === R.pos.p && b.pos?.o === R.pos.o && b.pct === n && b.done === (n >= 1 || b.done)) return; b.pos = { ...R.pos }; b.pct = n; if (n >= 1) b.done = true; S.save('books', R.id, b); };
  now ? f() : pT = setTimeout(f, 2500);
}
addEventListener('visibilitychange', () => { if (document.hidden && R.id) { savePos(true); const b = S.books.get(R.id); if (b && unsaved(b) && !b.drive.off) saveDrive(R.id); } }); addEventListener('online', () => S.flush());

/* top bar */
function chrome() {
  $('#top').replaceChildren(ib('back', 'Library', closeBook), h('b', {}, S.books.get(R.id)?.title || ''), R.mode === 'page' ? ib('pen', 'Draw on page', () => { $('#rd').classList.add('clean'); setTool(R.tool ? null : 'pen'); }) : null, ib('search', 'Search', findSheet), ib('mark', 'Bookmark', bookmark), ib('list', 'Contents and notes', listSheet), ib('aa', 'Display settings', aaSheet));
  [...$('#top').childNodes].forEach((n) => n.nodeType === 3 && n.remove());
}
const here = () => S.marksOf(R.id, 'bm').filter((m) => { if (R.mode === 'page') return m.p === R.pos.p; const i = R.spans?.length ? key(R.pos.p, R.pos.o) : 0, k = key(m.p, m.o || 0); return k >= i && k < nextKey(); });
function nextKey() { if (R.page + 1 >= R.pages) return key(R.sec.b + 1, 0); const L = book.getBoundingClientRect().left - book.scrollLeft + (R.page + 1) * R.W; const s = R.spans.find((q) => q.getClientRects()[0]?.left >= L); return s ? key(s._pos[0], s._pos[1]) : key(R.sec.b + 1, 0); }
function ribbon() { if (R.x && (R.mode === 'page' || R.sec)) $('#ribbon').hidden = !here().length; }
function bookmark() {
  const m = here(); if (m.length) m.forEach((x) => S.remove('marks', x.id)); else { const s = R.mode === 'book' && R.spans.find((q) => q._t && key(q._pos[0], q._pos[1] + q._pos[2]) > key(R.pos.p, R.pos.o)); S.save('marks', S.id(), { t: 'bm', book: R.id, p: R.pos.p, o: R.mode === 'book' ? R.pos.o : 0, q: s ? s.parentNode.textContent.slice(0, 90) : '', at: Date.now() }); }
  ribbon();
}

/* gestures in book view */
let drag = null;
book.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.button) return; drag = { x: e.clientX, y: e.clientY, t: Date.now(), sel: hasSel(), id: e.pointerId, mouse: e.pointerType === 'mouse' };
  // Android selects a word on press and hold; do it here if the browser did not
  const d = drag; if (!d.mouse) setTimeout(() => { if (drag !== d || d.on || hasSel()) return; const c = document.caretRangeFromPoint?.(d.x, d.y); if (!c || c.startContainer.nodeType !== 3 || !flow.contains(c.startContainer)) return; const s = getSelection(); s.collapse(c.startContainer, c.startOffset); s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); d.word = true; }, 620); });
book.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id || drag.mouse) return; if (drag.word) { const c = document.caretRangeFromPoint(e.clientX, e.clientY); if (c && flow.contains(c.startContainer)) getSelection().extend(c.startContainer, c.startOffset); return; } if (hasSel()) return; const dx = e.clientX - drag.x; if (drag.on || (Math.abs(dx) > 9 && Date.now() - drag.t < 400)) { drag.on = true; book.scrollLeft = R.page * R.W - dx; } });
const up = (e) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag, dx = e.clientX - d.x, dy = e.clientY - d.y; drag = null;
  if (e.type === 'pointercancel') { if (d.on) turnTo(R.page, true); return; }
  if (d.word) return; if (d.on) { if (Math.abs(dx) > 40) { const s = Math.sign(-dx); if (R.page + s < 0 && R.k === 0) turnTo(0, true); else turn(s); } else turnTo(R.page, true); return; }
  if (d.sel) { if (Date.now() - d.t < 300) setTimeout(() => { if (!hasSel()) clearSel(); }, 0); return; }
  if (Date.now() - d.t > 450 || Math.hypot(dx, dy) > 12 || hasSel()) return;
  const m = e.target.closest?.('mark[data-id]'); if (m) return noteSheet(m.dataset.id);
  const f = e.target.closest?.('figure'), x = e.clientX / innerWidth; if (x < .24) return turn(-1); if (x > .76) return turn(1);
  if (f && $('#rd').classList.contains('clean')) { R.pos = { p: f._b.p, o: f._b.o }; setMode('page'); return toast('Original page. Pinch to zoom. Switch back in the menu.'); }
  $('#rd').classList.toggle('clean');
};
book.addEventListener('pointerup', up); book.addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { if (!R.id || !$('#sheet').hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); turn(1); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); } });

/* highlights and notes */
const hasSel = () => { const s = getSelection(); return s && !s.isCollapsed && flow.contains(s.anchorNode); };
function clearSel() { $('#sel').hidden = true; pick = null; svg.querySelectorAll('.pick').forEach((x) => x.remove()); hideDef(); const s = getSelection(); if (s && flow.contains(s.anchorNode)) s.removeAllRanges(); }
function nodeAt(span, off) { const w = document.createTreeWalker(span, 4); let n, l = null; while ((n = w.nextNode())) { l = n; if (off < n.length) return [n, off]; off -= n.length; } return [l, l ? l.length : 0]; }
function selRange() {
  if (!hasSel()) return null; const r = getSelection().getRangeAt(0); let a = null, z = null, q = '';
  for (const s of R.spans) { if (!s._t || !r.intersectsNode(s)) continue; const t = document.createRange(); t.selectNodeContents(s); let i = 0, j = s._t.length;
    if (s.contains(r.startContainer)) { t.setEnd(r.startContainer, r.startOffset); i = t.toString().length; t.selectNodeContents(s); }
    if (s.contains(r.endContainer)) { t.setEnd(r.endContainer, r.endOffset); j = t.toString().length; }
    if (j <= i) continue; q += s._t.slice(i, j); if (!a) a = [s._pos[0], s._pos[1] + i]; z = [s._pos[0], s._pos[1] + j]; }
  return a && q.trim() ? { p: a[0], o: a[1], p2: z[0], o2: z[1], q: q.trim().slice(0, 4000) } : null;
}
const COL = { y: 'Yellow', b: 'Blue', g: 'Green', r: 'Red' }; let held = null;
function addHl(c, u) { const r = selRange() || held; if (!r) return; const id = S.id(); S.save('marks', id, { t: 'hl', book: R.id, ...r, c, ...(u ? { u: true } : {}), n: '', at: Date.now() }); clearSel(); paintMarks(); if (R.mode === 'page') drawInk(); return id; }
const press = (e) => e.preventDefault(); // keep the selection while a button is pressed
$('#sel').append(...Object.entries(COL).map(([c, l]) => h('button', { class: 'dot ' + c, 'aria-label': 'Highlight ' + l, onpointerdown: press, onmousedown: press, onclick: () => addHl(c) })), h('button', { class: 't', style: 'text-decoration:underline;text-decoration-thickness:3px;text-decoration-color:#d1382c;text-underline-offset:4px;font-size:19px', 'aria-label': 'Underline', onpointerdown: press, onmousedown: press, onclick: () => addHl('r', true) }, 'U'), h('button', { class: 't', onpointerdown: press, onmousedown: press, onclick: () => { const id = addHl('y'); if (id) noteSheet(id, true); } }, 'Note'), h('button', { class: 't', onpointerdown: press, onmousedown: press, onclick: () => { const q = (selRange() || held)?.q; clearSel(); if (q) copy(q); } }, 'Copy'));
let selT; document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(() => { if (R.mode === 'page') return; const r = R.id && R.mode === 'book' ? selRange() : null; if (r) held = r; $('#sel').hidden = !r; if (r) { $('#rd').classList.add('clean'); defineSel(r); } else if (R.mode === 'book') hideDef(); }, 180); });

/* dictionary: hold a word to see its meaning */
const POS = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' }; let dRunW = 0, dKey = '';
function hideDef() { $('#def').hidden = true; dKey = ''; dRunW++; }
function defineSel(r) {
  const w = r.q, sel = getSelection(); if (w.split(/\s+/).length > 4 || w.length > 60 || !/\p{L}/u.test(w)) return hideDef();
  const s = R.spans.find((x) => x._t && x._pos[0] === r.p && x._pos[1] <= r.o && x._pos[1] + x._t.length > r.o), e = s?.closest('p,div,h1,h2,h3'); if (!e) return;
  const pre = document.createRange(); pre.selectNodeContents(e); const g = sel.getRangeAt(0); try { pre.setEnd(g.startContainer, g.startOffset); } catch { return; } const all = e.textContent, i = pre.toString().length;
  define(w, all, i, g.getBoundingClientRect());
}
// a small popup beside the word, filled from the dictionary files that ship with the app
async function define(word, text, i, at) {
  const k = word + i + text.length; if (k === dKey) return; hideDef(); dKey = k; const run = ++dRunW, box = $('#def'), w = clean(word); if (!w) return;
  let res = null; try { res = await lookup(word, text.slice(0, i).match(/([\p{L}-]+)\s+$/u)?.[1], text.slice(i + word.length).match(/^\s+([\p{L}-]+)/u)?.[1]); } catch { /* files missing */ } if (run !== dRunW) return;
  const say = !res ? 'The dictionary could not load.' : !res.length ? 'No meaning found for this word.' : null;
  box.replaceChildren(...(say ? [h('b', {}, w), h('p', {}, say)] : res.slice(0, 2).flatMap(([head, parts]) => [h('b', {}, head), ...parts.slice(0, 2).map(([p, ...ss]) => h('div', {}, h('i', { class: 'dim' }, POS[p]), h('ol', {}, ...ss.slice(0, 2).map(([d]) => h('li', {}, d)))))])));
  box.hidden = false; box.scrollTop = 0; const v = $('#rd').getBoundingClientRect(), ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), up = at.top - v.top - 14, down = v.bottom - at.bottom - 100, above = !(ios && down > 150) && (up > 190 || up > down); // Safari puts its own Copy bar above the word
  box.style.maxHeight = Math.min(260, Math.max(90, above ? up : down)) + 'px'; const bw = box.offsetWidth, bh = box.offsetHeight;
  box.style.left = Math.max(8, Math.min(v.width - bw - 8, (at.left + at.right) / 2 - v.left - bw / 2)) + 'px'; box.style.top = (above ? at.top - v.top - bh - 8 : at.bottom - v.top + (ios ? 26 : 8)) + 'px';
}
let pick = null; // text chosen on the original page: { raw, a, b }
function showPick() {
  svg.querySelectorAll('.pick').forEach((x) => x.remove()); if (!pick) return; const { raw, a, b } = pick, m = { p: raw.n, o: a, p2: raw.n, o2: b };
  for (const [x, y, w, ht] of rects(raw, m)) { const e = document.createElementNS(ns, 'rect'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('width', w); e.setAttribute('height', ht); e.setAttribute('class', 'pick'); svg.append(e); }
  held = { ...m, q: raw.text.slice(a, b) }; $('#sel').hidden = false; $('#rd').classList.add('clean');
}
function stretch(cx, cy) { // drag after holding: extend to the word under the finger
  if (!pick) return; const b = stage.getBoundingClientRect(), x = (cx - b.left) / b.width * R.pw, y = (cy - b.top) / b.height * R.ph, { raw } = pick; let r = null, best = 1e9;
  for (const q of raw.rows) { const d = Math.abs(y - (q.y - q.size * .35)) + Math.max(0, q.x0 - x, x - q.x1) * .5; if (d < best) { best = d; r = q; } } if (!r) return;
  let i = 0; for (const [k, l, px, w] of r.map) if (x >= px) i = k + Math.min(l, Math.floor((x - px) / (w || 1) * l)); let u = i, v = i; while (u > 0 && r.t[u - 1] !== ' ') u--; while (v < r.t.length && r.t[v] !== ' ') v++;
  pick.a = Math.min(pick.from, r.o + u); pick.b = Math.max(pick.to, r.o + v); if (pick.b - pick.a > pick.to - pick.from) hideDef(); showPick();
}
async function defineAt(cx, cy) { // hold a word on the original page
  const raw = await R.x.raw(R.pos.p).catch(() => null), b = stage.getBoundingClientRect(); if (!raw || R.mode !== 'page') return; const x = (cx - b.left) / b.width * R.pw, y = (cy - b.top) / b.height * R.ph;
  const r = raw.rows.find((q) => y > q.y - q.size * 1.05 && y < q.y + q.size * .4 && x >= q.x0 - 2 && x <= q.x1 + 2), m = r?.map.find((q) => x >= q[2] - 1 && x <= q[2] + q[3] + 1); if (!m) return raw.rows.length ? null : toast('This page is a scan, so its words cannot be looked up.');
  let i = Math.min(r.t.length - 1, m[0] + Math.floor((x - m[2]) / m[3] * m[1])); const L = /[\p{L}\p{N}'’-]/u; if (!L.test(r.t[i] || '')) return; let j = i; while (i > 0 && L.test(r.t[i - 1])) i--; while (j < r.t.length && L.test(r.t[j])) j++;
  pick = { raw, a: r.o + i, b: r.o + j, from: r.o + i, to: r.o + j }; showPick(); define(r.t.slice(i, j), raw.text, r.o + i, { left: cx - 20, right: cx + 20, top: cy - 16, bottom: cy + 14 });
}
const copy = (t) => { Native.copy(t); toast('Copied'); };
function paintMarks() {
  if (!R.id || !R.spans || R.mode !== 'book') return; const hl = S.marksOf(R.id, 'hl'); if (R.find) hl.push(R.find); if (hasSel()) return;
  for (const s of R.spans) {
    if (!s._t) continue; const a = key(s._pos[0], s._pos[1]), z = a + s._t.length, on = hl.filter((m) => key(m.p, m.o) < z && key(m.p2, m.o2) > a), sig = on.map((m) => m.id + m.c + !!m.u + !!m.n + m.o).join();
    if ((s._sig || '') === sig) continue; s._sig = sig;
    if (!on.length) { s.textContent = s._t; continue; }
    const cuts = [...new Set([0, s._t.length, ...on.flatMap((m) => [key(m.p, m.o) - a, key(m.p2, m.o2) - a])])].filter((x) => x >= 0 && x <= s._t.length).sort((x, y) => x - y), out = [];
    for (let i = 0; i + 1 < cuts.length; i++) { const t = s._t.slice(cuts[i], cuts[i + 1]), m = on.findLast((q) => key(q.p, q.o) <= a + cuts[i] && key(q.p2, q.o2) >= a + cuts[i + 1]); if (!m) out.push(t); else { const e = h('mark', { class: (m.c || 'y') + (m.u ? ' u' : '') + (m.n ? ' n' : '') + (m.id === 'find' ? ' find' : '') }, t); if (m.id !== 'find') e.dataset.id = m.id; out.push(e); } }
    s.replaceChildren(...out);
  }
}
function noteSheet(id, fresh) {
  const m = S.marks.get(id); if (!m) return; const ta = h('textarea', { value: m.n || '', placeholder: 'Write a note', 'aria-label': 'Note' }); let c = m.c, gone = false;
  const q = m.q ? h('div', { class: 'it ' + m.c, style: 'border:0' }, h('q', {}, m.q)) : null;
  sheet(m.t === 'note' ? `Note on page ${m.p}` : m.u ? 'Underline' : 'Highlight', q, ta, h('div', { class: 'row', style: 'margin-top:12px' }, ...(m.t === 'hl' ? Object.entries(COL).map(([k, l]) => h('button', { class: 'dot ' + k + (k === c ? ' on' : ''), 'aria-label': l, onclick: (e) => { c = k; [...e.target.parentNode.querySelectorAll('.dot')].forEach((d) => d.classList.toggle('on', d === e.target)); q.className = 'it ' + k; } })) : []), h('span', { class: 'grow' }), h('button', { class: 'chip', onclick: () => { gone = true; closeSheet(); } }, 'Delete'), h('button', { class: 'btn', onclick: closeSheet }, 'Done')));
  onClose = () => { const now = S.marks.get(id); const n = ta.value.trim(); if (gone || (m.t === 'note' && !n)) S.remove('marks', id); else if (now && (n !== (now.n || '') || c !== now.c)) S.save('marks', id, { ...now, n, c }); paintMarks(); if (R.mode === 'page') drawInk(); };
  if (fresh) ta.focus();
}

/* contents, notes, search */
function listSheet(tab) {
  if (typeof tab !== 'string') tab = R.toc.length ? 'toc' : 'notes';
  const seg = h('div', { class: 'seg', style: 'margin:14px 0 4px' }, ...[['toc', 'Contents'], ['notes', 'Notes'], ['bm', 'Bookmarks']].map(([k, l]) => h('button', { class: k === tab ? 'on' : '', onclick: () => listSheet(k) }, l)));
  const at = (p, o) => () => { closeSheet(); $('#rd').classList.add('clean'); jump(p, o); }, none = (t) => [h('p', { class: 'dim' }, t)]; let body, extra = null;
  if (tab === 'toc') body = R.toc.length ? R.toc.map((t) => h('button', { class: 'it', style: `padding-left:${t.d * 18}px`, onclick: at(t.p) }, h('span', { class: 'row' }, h('span', { class: 'grow' }, t.t), h('small', {}, t.p + '')))) : none('This PDF has no table of contents inside it. Use the page slider or search.');
  else if (tab === 'bm') { const l = S.marksOf(R.id, 'bm'); body = l.length ? l.map((m) => h('button', { class: 'it', onclick: at(m.p, m.o) }, h('span', {}, m.q || 'Page ' + m.p), h('br'), h('small', {}, 'Page ' + m.p))) : none('Tap the bookmark icon to save a page here.'); }
  else {
    const l = S.marksOf(R.id).filter((m) => m.t === 'hl' || m.t === 'note' || (m.t === 'ink' && m.s?.length));
    extra = h('div', { class: 'wrap', style: 'margin-top:12px' }, h('button', { class: 'chip', onclick: () => { const id = S.id(); S.marks.set(id, { t: 'note', book: R.id, p: R.pos.p, o: R.pos.o, n: '', at: Date.now() }); noteSheet(id, true); } }, `Add note to page ${R.pos.p}`), l.length ? h('button', { class: 'chip', onclick: () => exportNotes() }, 'Export notes') : null);
    body = l.length ? l.map((m) => h('div', { class: 'it ' + (m.c || '') }, h('button', { style: 'width:100%;text-align:left', onclick: m.t === 'ink' ? async () => { closeSheet(); R.pos = { p: m.p, o: 0 }; await setMode('page'); } : at(m.p, m.o) }, m.q ? h('q', {}, m.q.length > 260 ? m.q.slice(0, 260) + '…' : m.q) : null, m.n ? h('em', {}, m.n) : null, m.t === 'ink' ? 'Drawing' : null, h('small', {}, ' Page ' + m.p)), m.t !== 'ink' ? h('button', { class: 'dim', style: 'min-height:40px;text-decoration:underline', onclick: () => noteSheet(m.id, true) }, 'Edit') : null)) : none('Press and hold a word in Book view, then pick a colour or tap Note.');
  }
  sheet('In this book', seg, extra, ...body);
}
function notesText(id) {
  const b = S.books.get(id), l = S.marksOf(id).filter((m) => m.t === 'hl' || m.t === 'note'); return `# Notes from ${b.title}\n\n` + l.map((m) => (m.q ? `> ${m.q}\n\n` : '') + (m.n ? m.n + '\n\n' : '') + `Page ${m.p}\n`).join('\n---\n\n');
}
async function exportNotes() {
  const b = S.books.get(R.id), md = notesText(R.id);
  sheet('Your notes', h('textarea', { value: md, readOnly: true, style: 'height:46vh;margin-top:12px', 'aria-label': 'Notes text' }), h('button', { class: 'btn', style: 'width:100%;margin-top:12px', onclick: () => copy(md) }, 'Copy all'), h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => Native.share(b.title, md) }, 'Share'));
}
let fRun = 0;
function findSheet() {
  const i = h('input', { type: 'search', placeholder: 'Word or phrase', enterKeyHint: 'search', 'aria-label': 'Search this book' }), st = h('p', { class: 'dim', role: 'status' }), out = h('div');
  i.onkeydown = async (e) => {
    if (e.key !== 'Enter') return; i.blur(); const q = i.value.trim().toLowerCase(), run = ++fRun; out.replaceChildren(); if (q.length < 2) return; let n = 0;
    for (let p = 1; p <= R.N && n < 200; p++) {
      if (p % 5 === 1) st.textContent = `${n} found, searching page ${p} of ${R.N}`; const t = (await R.x.raw(p).catch(() => ({ text: '' }))).text, lo = t.toLowerCase(); if (run !== fRun || !R.x) return;
      for (let k = lo.indexOf(q); k >= 0 && n < 200; k = lo.indexOf(q, k + q.length)) { n++; const a = Math.max(0, k - 50), at = k; out.append(h('button', { class: 'it', onclick: () => { closeSheet(); $('#rd').classList.add('clean'); R.find = { id: 'find', p, o: at, p2: p, o2: at + q.length, c: 'b' }; jump(p, at).then(paintMarks); } }, h('span', {}, (a ? '…' : '') + t.slice(a, k), h('b', {}, t.slice(k, k + q.length)), t.slice(k + q.length, k + q.length + 70) + '…'), h('br'), h('small', {}, 'Page ' + p))); }
    }
    st.textContent = n >= 200 ? 'First 200 results' : n ? `${n} found` : 'Nothing found. Scanned PDFs hold pictures of text, which cannot be searched.';
  };
  sheet('Search', h('div', { style: 'height:12px' }), i, st, out); onClose = () => { fRun++; }; i.focus();
}

/* original page view: exact layout, zoom, pen */
const orig = $('#orig'), stage = $('#stage'), cv = stage.querySelector('canvas'), svg = stage.querySelector('svg'); let rTask = null, pgRun = 0;
async function showPage() {
  const run = ++pgRun, n = R.pos.p; if (R.shown !== n) clearSel(); hideDef(); if (R.shown !== n) { R.z = 1; orig.scrollTo(0, 0); } R.shown = n; status(); savePos();
  try {
    const pg = await R.pdf.getPage(n); if (run !== pgRun) return; const v1 = pg.getViewport({ scale: 1 }); R.pw = v1.width; R.ph = v1.height; size();
    const w = stage.clientWidth, sc = Math.min(w * Math.min(3, devicePixelRatio || 1), 4000) / v1.width, v = pg.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
    rTask?.cancel(); rTask = pg.render({ canvasContext: c.getContext('2d'), viewport: v }); await rTask.promise; if (run !== pgRun) return;
    cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); svg.setAttribute('viewBox', `0 0 ${R.pw} ${R.ph}`); wait(''); drawInk();
  } catch (e) { if (e?.name !== 'RenderingCancelledException') { wait(''); toast('This page could not be drawn'); } }
}
function size() { const fit = Math.min(orig.clientWidth, orig.clientWidth > 700 ? orig.clientHeight * R.pw / R.ph : 1e9), w = Math.floor(fit * R.z); stage.style.width = w + 'px'; stage.style.height = Math.floor(w * R.ph / R.pw) + 'px'; }
const ns = 'http://www.w3.org/2000/svg', INK = { ink: 'var(--ink)', red: '#d1382c', blue: '#2f78c4', yellow: '#f0c419', green: '#58a83c' };
const inkId = () => `ink-${R.id}-${R.pos.p}`;
function pathEl(s) { const p = document.createElementNS(ns, 'path'); let d = ''; for (let i = 0; i < s.d.length; i += 2) d += (i ? 'L' : 'M') + s.d[i] / 10 + ' ' + s.d[i + 1] / 10; if (s.d.length === 2) d += 'l.1 0'; p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', INK[s.c] || INK.ink); p.setAttribute('stroke-width', s.w); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); if (s.t === 'mk') p.setAttribute('opacity', .38); return p; }
async function drawInk() {
  if (!R.x || R.stroke) return; const n = R.pos.p, raw = await R.x.raw(n).catch(() => null); if (!R.x || n !== R.pos.p || R.stroke) return; svg.replaceChildren();
  if (raw) for (const m of S.marksOf(R.id, 'hl')) if (m.p <= n && m.p2 >= n) {
    for (const [x0, y0, w, ht] of rects(raw, m)) { const b = document.createElementNS(ns, 'rect'); b.setAttribute('x', x0); b.setAttribute('y', m.u ? y0 + ht * .88 : y0); b.setAttribute('width', w); b.setAttribute('height', m.u ? 1.4 : ht); b.setAttribute('class', m.c); const big = document.createElementNS(ns, 'rect'); for (const [k, v] of [['x', x0], ['y', y0 - 3], ['width', w], ['height', ht + 6], ['fill', 'transparent']]) big.setAttribute(k, v); big.dataset.id = m.id; svg.append(big); b.style.pointerEvents = 'none'; b.style.fill = m.u ? 'var(--l)' : 'var(--h)'; b.style.opacity = m.u ? 1 : .6; svg.append(b); } }
  for (const s of S.marks.get(inkId())?.s || []) svg.append(pathEl(s));
}
function setTool(t) {
  R.tool = t; R.color ||= 'red'; svg.classList.toggle('draw', !!t); $('#pens').hidden = !t; if (!t) return;
  const tb = (k, l) => ib(k, l, () => setTool(k), t === k ? 'on' : '');
  $('#pens').replaceChildren(tb('pen', 'Pen'), tb('marker', 'Highlighter'), tb('erase', 'Eraser'), ...['ink', 'red', 'blue', 'yellow'].map((c) => h('button', { class: 'dot' + (R.color === c ? ' on' : ''), style: `--h:${INK[c]}`, 'aria-label': c + ' colour', onclick: () => { R.color = c; setTool(R.tool === 'erase' ? 'pen' : R.tool); } })), ib('undo', 'Undo', () => { const u = R.undo.pop(); if (u) { const m = S.marks.get(u.id) || { t: 'ink', book: R.id, p: u.p }; S.save('marks', u.id, { ...m, s: u.s }); drawInk(); } }), ib('x', 'Stop drawing', () => setTool(null)));
}
const pt = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * R.pw, (e.clientY - r.top) / r.height * R.ph]; };
function saveInk(s) { const id = inkId(), m = S.marks.get(id) || { t: 'ink', book: R.id, p: R.pos.p }; if (JSON.stringify(s).length > 220000) { toast('This page is full of ink. Erase some to add more.'); return false; } R.undo.push({ id, p: R.pos.p, s: m.s || [] }); if (R.undo.length > 40) R.undo.shift(); S.save('marks', id, { ...m, s }); return true; }
const erase = (e) => { const [x, y] = pt(e), old = S.marks.get(inkId())?.s || [], s = old.filter((q) => { for (let i = 0; i < q.d.length; i += 2) if (Math.hypot(q.d[i] / 10 - x, q.d[i + 1] / 10 - y) < 8 + q.w / 2) return false; return true; }); if (s.length < old.length) { saveInk(s); R.stroke = null; drawInk(); } };
svg.addEventListener('pointerdown', (e) => { if (!R.tool || !e.isPrimary || pinch) return; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch { /* fine */ } if (R.tool === 'erase') { R.er = true; return erase(e); } const [x, y] = pt(e); R.stroke = { t: R.tool === 'marker' ? 'mk' : 'pen', c: R.color, w: R.tool === 'marker' ? 13 : 1.8, d: [Math.round(x * 10), Math.round(y * 10)] }; svg.append(R.sEl = pathEl(R.stroke)); });
svg.addEventListener('pointermove', (e) => { if (R.er) return erase(e); if (!R.stroke) return; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [x, y] = pt(c), d = R.stroke.d; if (Math.hypot(x - d[d.length - 2] / 10, y - d[d.length - 1] / 10) > .8) d.push(Math.round(x * 10), Math.round(y * 10)); } const n = pathEl(R.stroke); R.sEl.replaceWith(n); R.sEl = n; });
const endS = () => { R.er = false; const s = R.stroke; if (!s) return; R.stroke = null; if (!saveInk([...(S.marks.get(inkId())?.s || []), s])) drawInk(); };
svg.addEventListener('pointerup', endS); svg.addEventListener('pointercancel', endS);
/* pinch, swipe and tap on the original page */
let pinch = null, tp = null, lastTap = 0, tapT;
const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
orig.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { if (R.stroke) { R.stroke = null; R.sEl?.remove(); } const r = stage.getBoundingClientRect(), mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2; pinch = { d: dist(e.touches), z: R.z, fx: (mx - r.left) / r.width, fy: (my - r.top) / r.height }; tp = null; } }, { passive: true });
orig.addEventListener('touchmove', (e) => { if (hold) return e.preventDefault(); if (!pinch || e.touches.length !== 2) return; e.preventDefault(); zoomTo(pinch.z * dist(e.touches) / pinch.d, pinch.fx, pinch.fy, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); }, { passive: false });
orig.addEventListener('touchend', (e) => { if (pinch && !e.touches.length) { setTimeout(() => pinch = null, 50); showPage(); } });
function zoomTo(z, fx, fy, cx, cy) { R.z = Math.max(1, Math.min(5, z)); size(); const r = stage.getBoundingClientRect(); orig.scrollLeft += r.left + fx * r.width - cx; orig.scrollTop += r.top + fy * r.height - cy; }
orig.addEventListener('pointerdown', (e) => { if (!e.isPrimary || R.tool) return; const d = tp = { x: e.clientX, y: e.clientY, t: Date.now() };
  setTimeout(() => { if (tp === d && !d.moved && !pinch) { tp = null; clearSel(); hold = true; defineAt(d.x, d.y); } }, 520); });
let hold = false; for (const t of ['pointerup', 'pointercancel']) orig.addEventListener(t, () => { setTimeout(() => hold = false, 0); });
orig.addEventListener('pointermove', (e) => { if (hold && pick) stretch(e.clientX, e.clientY); });
orig.addEventListener('pointermove', (e) => { if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 10) tp.moved = true; }); orig.addEventListener('scroll', () => { if (tp) tp.moved = true; }); orig.addEventListener('contextmenu', (e) => e.preventDefault());
const swipe = (e) => { if (!tp || R.tool || pinch) return; const dx = e.clientX - tp.x, dy = e.clientY - tp.y, t = Date.now() - tp.t; tp = null;
  if (R.z < 1.05 && Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) return turn(dx < 0 ? 1 : -1);
  if (e.type !== 'pointerup' || t > 400 || Math.hypot(dx, dy) > 12) return; if (!$('#def').hidden || pick) return clearSel(); if (e.target.dataset?.id) return noteSheet(e.target.dataset.id); const x = e.clientX / innerWidth, now = Date.now();
  if (now - lastTap < 300) { clearTimeout(tapT); lastTap = 0; const r = stage.getBoundingClientRect(); zoomTo(R.z > 1.05 ? 1 : 2.2, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.clientX, e.clientY); return showPage(); }
  if (R.z < 1.05 && x < .2) return turn(-1); if (R.z < 1.05 && x > .8) return turn(1);
  lastTap = now; tapT = setTimeout(() => $('#rd').classList.toggle('clean'), 300); };
orig.addEventListener('pointerup', swipe); orig.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (tp && t && e.touches.length === 0) { const dx = t.clientX - tp.x, dy = t.clientY - tp.y; if (R.z < 1.05 && !R.tool && Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) { tp = null; turn(dx < 0 ? 1 : -1); } } });

/* start */
$('#libAa').append(icon('aa')); $('#libAa').onclick = aaSheet; display();
if (File.web) { $('#empty p').textContent = 'From your Google Drive. Your highlights and notes are saved inside the same PDF.'; navigator.storage?.persist?.().catch(() => {}); if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === '127.0.0.1') navigator.serviceWorker?.register('sw.js').catch(() => {}); if (File.cloud.connected()) File.cloud.who().catch(() => {}); }
S.boot().then(() => { if (File.web && File.cloud.renew()) return; let was = ''; try { was = localStorage.getItem('ns-open'); } catch { was = ''; } mem('ns-open', ''); if (location.hash) history.replaceState(null, '', location.pathname); Native.ready(); if (was) { let id; try { id = localStorage.getItem('ns-last'); } catch { id = null; } if (id && S.books.has(id) && !R.id) openBook(id); } });
window.__ns = { R, S };
window.__back = () => { if (!$('#sheet').hidden) closeSheet(); else if (!$('#def').hidden) clearSel(); else if (R.tool) setTool(null); else if (R.id) closeBook(); else return false; return true; };
// saves that could not reach the PDF (no internet, app closed) go out when the connection returns, the app comes back, or every few minutes while any wait
let pushing = false;
addEventListener('offline', () => { if (!R.id) library(); }); addEventListener('online', () => { if (!R.id) library(); });
async function pushAll() { if (pushing || navigator.onLine === false || (File.web && !File.cloud.connected())) return; pushing = true; try { for (const [id, b] of [...S.books]) if (unsaved(b) && !b.drive.off) await saveDrive(id); } finally { pushing = false; } }
setTimeout(pushAll, 4000); setInterval(() => { if (!document.hidden && [...S.books.values()].some((b) => unsaved(b) && !b.drive.off)) pushAll(); }, 120000);
addEventListener('online', () => setTimeout(pushAll, 1500)); addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(pushAll, 1500); }); window.__online = () => setTimeout(pushAll, 1500);
