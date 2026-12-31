import { S } from './store.js';
import * as More from './more.js';
import { Extractor, letterAt } from './extract.js';
import * as File from './device.js';
import { ask2, toNative } from './android.js';
import { kind, openEpub, openText, notesIn, withNotes, booksIn } from './epub.js';
import * as Cloud from './cloud.js';
import { KINDS, KIND_LABEL, kindOf, isBook, categoryOf } from './kinds.js';
import { openBookAnim, closeBookAnim, stopBookAnim } from './bookanim.js';
import * as Col from './collections.js';
import * as Lock from './lock.js';
import * as Pages from './pages.js';
import * as Dirs from './folders.js';

// Lazy-loaded modules: keeps cold start fast on Helio G99 and Snapdragon 720G
let _sorter, _dict, _ann, _art, _namer, _disc, _turn, _cov, _und, _lens, _pod, _spl, _con, _fsync, Tmod = null, lensMod = null, splMod = null, podInst = null;
const getSorter = () => _sorter ||= import('./sorter.js');
const getDict = () => _dict ||= Promise.all([import('./dict.js'), import('./finance.js')]);
const getAnn = () => _ann ||= import('./annotate.js');
const getArt = () => _art ||= import('./article.js');
const getNamer = () => _namer ||= import('./namer.js');
const getDisc = () => _disc ||= import('./discover.js');
const getTurn = () => _turn ||= import('./turn.js').then((m) => (Tmod = m));
const getCov = () => _cov ||= import('./covers.js');
const getUnd = () => _und ||= import('./understand.js');
const getLens = () => _lens ||= import('./lens.js').then((m) => (lensMod = m));
const getPod = () => _pod ||= import('./podcast.js');
const getSpl = () => _spl ||= import('./split.js').then((m) => (splMod = m));
const getCon = () => _con ||= import('./concepts.js');
const getFsync = () => _fsync ||= import('./foldersync.js');
try { if (localStorage.getItem('ns-lens') === '1') getLens().catch(() => {}); } catch { /* ignore */ }

const $ = (s) => document.querySelector(s), root = document.documentElement;
const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) k === 'class' ? e.className = a[k] : k.startsWith('on') ? e[k] = a[k] : k in e && k !== 'style' ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...kids.filter((x) => x != null)); return e; };
const I = { next: 'M4 12h12M11 7l5 5-5 5M20 5v14', back: 'M15 5l-7 7 7 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5', mark: 'M7 4h10v16l-5-4-5 4z', list: 'M4 6h16M4 12h16M4 18h10', aa: 'M2.5 18L8 6l5.500 12M4.500 14h7M21 18v-7M21 14.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', more: 'M12 6v.01M12 12v.01M12 18v.01', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', marker: 'M9 15l-3 5h6l1-2M9 15l7-11 5 3-7 11z', erase: 'M9 20h11M6 17l-2-2 10-10 6 6-8 8H9z', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3', x: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z', drive: 'M7 18a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500z', fit: 'M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M9 9h6v6H9z', chart: 'M5 20v-8M12 20V5M19 20v-5', quote: 'M5 5h14v11h-8l-5 4v-4H5zM9 9h6M9 12h4', discover: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.3 1.2 2.1h4.6c.1-.8.5-1.6 1.2-2.1A6 6 0 0 0 12 3z', split: 'M4 5h16v14H4zM14 5v14' };
I.up = 'M12 15V4M8 8l4-4 4 4M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5'; I.folder = 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'; I.file = 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6'; I.note = 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3'; I.link = 'M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07L13 19.07'; I.feed = 'M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16M5 19a1 1 0 1 0 0.01 0';
I.mic = 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11a6 6 0 0 0 12 0M12 17v4';
const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', I[n]); s.append(p); return s; };
const ib = (n, label, f, cls = '') => h('button', { class: 'ic ' + cls, 'aria-label': label, title: label, onclick: f }, icon(n));
let tt; const toast = (m) => { $('#toast').textContent = m; $('#toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('#toast').hidden = true, 3200); };

/* ---------- display settings (kept per device: a phone and a tablet want different sizes) ---------- */
const FONTS = { Literata: 'Literata,serif', Merriweather: 'Merriweather,serif', Lora: 'Lora,serif', Atkinson: '"Atkinson Hyperlegible",sans-serif', System: 'system-ui,sans-serif' };
const PAPERS = { paper: ['Paper', '#eceae4', '#1d1c1a'], white: ['White', '#fff', '#141414'], sepia: ['Sepia', '#f1e4c8', '#46351f'], night: ['Night', '#1b1c1e', '#c9c6bf'], black: ['Black', '#000', '#b3b0a9'], kindle: ['Kindle', '#dddcd6', '#1c1c1c'], ink: ['E-ink', '#fff', '#000'] };
// no movement at all: asked for in Android, or an ink screen, where every step of an animation leaves a smear
const stillScreen = () => root.dataset.paper === 'ink' || matchMedia('(prefers-reduced-motion:reduce)').matches;
const smallScreen = Math.min(innerWidth, innerHeight) < 500;
let P = { paper: matchMedia('(prefers-color-scheme:dark)').matches ? 'night' : 'paper', font: 'Literata', size: smallScreen ? 18 : 19, lh: 1.6, m: smallScreen ? 20 : 26, just: true, dim: 0, warm: 0, turn: 'paper', haptic: true };
const hapticTick = () => { if (R.id) Cloud.noteTurn(R.id); if (P.haptic && !stillScreen()) try { navigator.vibrate?.(8); } catch { /* fine */ } };
try { P = { ...P, ...JSON.parse(localStorage.getItem('ns-display') || '{}') }; } catch { /* defaults */ }
// The page colours belong to the page: in a book the chosen one, in the library the normal look (dark stays dark, so nothing glares at night)
let tinted = '';
function tint() {
  const dark = P.paper === 'night' || P.paper === 'black', now = (!$('#rd').hidden && !$('#lib').classList.contains('stay')) || dark ? P.paper : 'paper'; if (now === tinted) return; tinted = root.dataset.paper = now;
  const c = PAPERS[now][1]; Native.bars(c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c, dark);
}
function display(save) {
  tint(); const s = root.style;
  s.setProperty('--fs', P.size + 'px'); s.setProperty('--lh', P.lh); s.setProperty('--ff', FONTS[P.font]); s.setProperty('--m', P.m + 'px');
  $('#flow').classList.toggle('just', P.just); $('#dark').style.opacity = P.dim * .7; $('#warm').style.opacity = P.warm * .55;
  if (save && R.id) setTimeout(() => R.id && plainSync(), 60);
  if (save) try { localStorage.setItem('ns-display', JSON.stringify(P)); } catch { /* not kept */ }
}
let insets = '';
window.__insets = (t, r, b, l) => {
  if (insets === (insets = [t, r, b, l, innerWidth, innerHeight].join())) return; // Android repeats this at every change of its bars: nothing new, the page stays as it is
  const s = root.style; s.setProperty('--st', t + 'px'); s.setProperty('--sr', r + 'px'); s.setProperty('--sb', b + 'px'); s.setProperty('--sl', l + 'px');
  if (R.id && R.x) { clearTimeout(rT); rT = setTimeout(() => R.mode === 'book' ? relayout() : showPage(), 60); }
};

/* ---------- sheets ---------- */
let onClose = null, sheetKind = '', sheetBack = null; // sheetBack: one step back inside a sheet
let opened = 0;
function sheet(title, ...kids) {
  closeSheet(); opened = Date.now();
  const sh = $('#sheet');
  sh.style.transform = '';
  sh.replaceChildren(h('div', { class: 'grab', 'aria-hidden': 'true' }), h('div', { class: 'row' }, h('h2', { class: 'grow' }, title), ib('x', 'Close', closeSheet)), ...kids.filter(Boolean));
  sh.hidden = $('#back').hidden = false; sh.scrollTop = 0; $('#lib').inert = true; // nothing behind an open sheet can be reached
}
// Android keeps the button positions it read while the sheet was sliding up; a change nobody sees makes it read them again (screen readers point at the right button)
$('#sheet').addEventListener('animationend', (e) => { const s = e.currentTarget; if (e.target === s) s.style.outline = s.style.outline ? '' : '0 solid transparent'; });
function closeSheet() { const f = onClose; onClose = null; sheetBack = null; sheetKind = ''; const sh = $('#sheet'); sh.hidden = $('#back').hidden = true; $('#lib').inert = !$('#learn').hidden || !$('#news').hidden; /* the course or news still lies over the library */ sh.classList.remove('full'); f?.(); }
// Pull down to close bottom sheet
let shDrag = null;
$('#sheet').addEventListener('pointerdown', (e) => {
  const sh = $('#sheet');
  if (sh.classList.contains('full') || sh.scrollTop > 2 || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  shDrag = { y: e.clientY, dy: 0, id: e.pointerId };
});
$('#sheet').addEventListener('pointermove', (e) => {
  if (!shDrag || e.pointerId !== shDrag.id) return;
  const dy = e.clientY - shDrag.y;
  if (dy > 8 && $('#sheet').scrollTop <= 0) { shDrag.dy = dy; $('#sheet').style.transform = `translate3d(0,${dy}px,0)`; }
});
const shEnd = (e) => {
  if (!shDrag || e.pointerId !== shDrag.id) return;
  const dy = shDrag.dy; shDrag = null;
  if (dy > 85) return closeSheet(); // it goes on down from where the finger left it
  const sh = $('#sheet'), was = sh.style.transform; sh.style.transform = ''; if (was && !stillScreen()) sh.animate([{ transform: was }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.85,.25,1)' });
};
$('#sheet').addEventListener('pointerup', shEnd);
$('#sheet').addEventListener('pointercancel', shEnd);
$('#back').onclick = () => { if (Date.now() - opened > 450) closeSheet(); }; // not the tap that opened it
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

function lockSection() {
  const st = window.Native?.lockState?.(); if (!st) return []; const lab = h('div', { class: 'lab' }, 'Fingerprint lock'); if (st === 'none') return [lab, h('p', { class: 'dim' }, 'Set a fingerprint or a screen lock on this device first.')];
  const b = (on, l) => h('button', { class: 'chip' + ((Native.lockState() === 'on') === on ? ' on' : ''), onclick: async () => { if ((Native.lockState() === 'on') === on) return; try { await ask2((cb) => Native.lockSet(cb, on)); toast(on ? 'Nightstand is locked when you leave it for a minute' : 'Lock is off'); } catch { /* not recognised: nothing changes */ } w.replaceChildren(b(true, 'On'), b(false, 'Off')); } }, l), w = h('div', { class: 'wrap' }); w.append(b(true, 'On'), b(false, 'Off')); return [lab, w];
}
function aaSheet() {
  const upd = (k, v, lay) => { P[k] = v; display(true); if (lay) relayout(); };
  const chips = (k, opts, lay = true) => h('div', { class: 'wrap' }, ...opts.map(([v, l, st]) => h('button', { class: 'chip' + (P[k] === v ? ' on' : ''), style: st || '', onclick: (e) => { [...e.target.parentNode.children].forEach((c) => c.classList.toggle('on', c === e.target)); upd(k, v, lay); } }, l)));
  const lab = (t) => h('div', { class: 'lab' }, t), size = h('b', { style: 'min-width:3em;text-align:center' }, P.size + '');
  const step = (d) => { P.size = Math.max(13, Math.min(38, P.size + d)); size.textContent = P.size; upd('size', P.size, true); };
  const range = (k, l) => h('input', { type: 'range', min: 0, max: 1, step: .02, value: P[k], 'aria-label': l, oninput: (e) => upd(k, +e.target.value) });
  sheet('Display', lab('Page colour while reading'),
    h('div', { class: 'sw' }, ...Object.entries(PAPERS).map(([k, [l, b, c]]) => h('button', { class: P.paper === k ? 'on' : '', style: `background:${b};color:${c}`, onclick: (e) => { [...e.target.parentNode.children].forEach((x) => x.classList.toggle('on', x === e.target)); upd('paper', k); } }, l))),
    h('p', { class: 'dim', style: 'margin:8px 0 0;font-size:13px' }, 'Kindle looks like an e-reader on any screen. E-ink is for real ink screens: black on white, nothing moves.'),
    lab('Dim the screen'), range('dim', 'Dim'), lab('Warm light'), range('warm', 'Warmth'),
    lab('Text size'), h('div', { class: 'row' }, h('button', { class: 'chip grow', 'aria-label': 'Smaller text', onclick: () => step(-1) }, 'A−'), size, h('button', { class: 'chip grow', 'aria-label': 'Larger text', style: 'font-size:21px', onclick: () => step(1) }, 'A+')),
    lab('Font'), chips('font', Object.keys(FONTS).map((f) => [f, f, `font-family:${FONTS[f]}`])),
    lab('Line spacing'), chips('lh', [[1.4, 'Tight'], [1.6, 'Normal'], [1.85, 'Loose']]),
    lab('Margins'), chips('m', [[16, 'Narrow'], [26, 'Normal'], [42, 'Wide']]),
    lab('Edges'), chips('just', [[true, 'Justified'], [false, 'Ragged right']]),
    lab('Page turn'), chips('turn', [['paper', 'Paper'], ['slide', 'Slide'], ['none', 'None']], false),
    lab('Haptic tick on page turn'), chips('haptic', [[true, 'On'], [false, 'Off']], false),
    window.Native?.addWidget ? lab('Add a widget to the home screen') : null, window.Native?.addWidget ? h('div', { class: 'wrap' }, ...[['read', 'Continue reading'], ['stats', 'Reading numbers'], ['today', 'Today and Ask']].map(([k, l]) => h('button', { class: 'chip', onclick: () => { if (!Native.addWidget(k)) return toast('Hold an empty spot on the home screen, tap Widgets, and pick Nightstand'); setTimeout(() => import('./widgets.js').then((m) => m.push({ kindOf, pctOf, categoryOf })).catch(() => {}), 4000); } }, l))) : null,
    lab('Finance Lens (tap finance terms for instant meanings)'), (() => {
      let cur = false; try { cur = localStorage.getItem('ns-lens') === '1'; } catch { /* ignore */ }
      const w = h('div', { class: 'wrap' });
      const mk = (v, l) => h('button', { class: 'chip' + (cur === v ? ' on' : ''), onclick: async () => { cur = v; const L = await getLens(); L.setLensOn(v); if (R.id && R.mode === 'book') L.applyLens(flow); w.replaceChildren(mk(true, 'On'), mk(false, 'Off')); } }, l);
      w.append(mk(true, 'On'), mk(false, 'Off'));
      return w;
    })(), ...lockSection());
}

/* ---------- PDF engine ---------- */
let lib = null;
const engine = async () => { if (!lib) { lib = await import('./pdf.min.js'); lib.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.js', import.meta.url).href; } return lib; };
const PW = new Set(); // passwords typed since the app started, never stored
const extractor = (doc) => doc.epub ? doc : new Extractor(doc, lib);
async function openPdf(blob, silent) {
  if (!blob.size) throw { code: 'zero' }; const k = await kind(blob); if (k === 'epub') return openEpub(blob); if (k === 'text') return openText(blob); if (k === 'other') throw { code: 'notbook' };
  const L = await engine();
  // Stream large PDFs (> 4 MB) by range instead of copying the whole file into a Uint8Array twice
  let src;
  if (blob.size > 4194304 && L.PDFDataRangeTransport) {
    class BlobRange extends L.PDFDataRangeTransport {
      constructor(bl) { super(bl.size, null); this.bl = bl; }
      requestDataRange(begin, end) { this.bl.slice(begin, end).arrayBuffer().then((b) => this.onDataRange(begin, new Uint8Array(b))); }
    }
    src = { range: new BlobRange(blob), rangeChunkSize: 131072, disableAutoFetch: true, disableStream: true, isEvalSupported: false };
  } else src = { data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false };
  const task = L.getDocument(src);
  let tried = 0; const known = [...PW];
  let shut = false, left = false; task.onPassword = (set, why) => {
    if (tried < known.length) return set(known[tried++]); if (silent) { shut = true; return task.destroy(); }
    const i = h('input', { type: 'password', 'aria-label': 'PDF password', autocomplete: 'off' }); let ok = false;
    sheet(why === 2 ? 'Wrong password, try again' : 'This PDF is locked', h('p', { class: 'dim' }, 'Enter its password. It is used once and not saved.'), i, h('button', { class: 'btn', style: 'margin-top:14px;width:100%', onclick: () => { ok = true; closeSheet(); PW.add(i.value); set(i.value); } }, 'Open'));
    onClose = () => { if (!ok) { left = true; task.destroy(); } }; i.focus();
  };
  return task.promise.catch((e) => { throw left ? { code: 'cancelled' } : shut ? { code: 'password' } : e?.name === 'InvalidPDFException' ? { code: 'damaged' } : e; });
}

S.save0 = S.save.bind(S); S.remove0 = S.remove.bind(S); // without marking the book as changed
/* ---------- synced helpers: highlight colour names and Up next queue ---------- */
const COL = { y: 'Yellow', b: 'Blue', g: 'Green', r: 'Red' };
const colMap = () => S.marks.get('cfg-colors')?.map || {};
const colName = (c) => (colMap()[c] || '').trim() || COL[c] || c;
const setColMap = (map) => S.save('marks', 'cfg-colors', { t: 'cfg', book: '-', map });
const leaveQueue = (id) => { const q = queue(); if (q.includes(id)) setQueue(q.filter((x) => x !== id)); try { const d = JSON.parse(localStorage.getItem('ns-snap-lib')); if (d?.f?.[0] === id) { d.f = null; localStorage.setItem('ns-snap-lib', JSON.stringify(d)); } } catch { /* only the quick picture */ } }; // finished: no longer next
const queue = () => (S.marks.get('cfg-queue')?.list || []).filter((id) => S.books.has(id));
const setQueue = (list) => S.save('marks', 'cfg-queue', { t: 'cfg', book: '-', list: [...new Set(list)] });
const inQueue = (id) => queue().includes(id);

/* ---------- library ---------- */
const covers = new Map();
const covObs = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { covObs.unobserve(e.target); const id = e.target.dataset.cid; if (id) loadCover(id, e.target); }
}, { rootMargin: '300px' }) : null;
const CLOTH = [
  ['#243b53', '#f0f4f8'], ['#2d4a3e', '#eef5f0'], ['#5c2a2e', '#f9ecec'], ['#6b4f2a', '#faf3e6'], ['#334155', '#f1f5f9'],
  ['#4a3254', '#f6eef9'], ['#6e3b2e', '#fbf0ec'], ['#1f4e52', '#eaf5f5'], ['#3b3a36', '#f4f3ef'], ['#434f2c', '#f2f5eb'],
  ['#4f2d3a', '#f9eff2'], ['#283e56', '#eef4fa'], ['#5a4228', '#faf3ea'], ['#2b4640', '#edf6f4'],
];
function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); x ^= x >>> 16; x = Math.imul(x, 2246822507); x ^= x >>> 13; return x >>> 0; }
function splitTitleAuthor(b) {
  const t = String(b?.title || 'Untitled').trim();
  if (b?.author) return [t, String(b.author).trim()];
  const m = t.match(/^(.+?)\s+[—–-]\s+([A-Z][\w .'-]{2,40})$/);
  return m ? [m[1].trim(), m[2].trim()] : [t, b?.shelf || ''];
}
function madeCoverEl(b) {
  const [title, author] = splitTitleAuthor(b);
  const [bg, ink] = CLOTH[hashStr(title + '|' + author) % CLOTH.length];
  return h('div', { class: 'made', style: `background:${bg};color:${ink}` },
    h('div', { class: 'mt' }, title),
    author ? h('div', { class: 'ma' }, author) : null);
}
function spineStyle(b) {
  const [title, author] = splitTitleAuthor(b);
  const [, ink] = CLOTH[hashStr(title + '|' + author) % CLOTH.length];
  const hPx = 184 + (hashStr((b?.title || '') + '|h') % 5) * 7;
  const pg = Number(b?.pages) || 0;
  const wPx = pg > 440 ? 62 : pg > 260 ? 56 : pg > 120 ? 52 : pg > 0 ? 48 : 50 + (hashStr((b?.title || '') + '|w') % 3) * 4;
  return `--sp-h:${hPx}px;--sp-w:${wPx}px;--sp-ink:${ink}`;
}
async function loadCover(id, box) {
  const b = S.books.get(id);
  if (b?.cover?.mode === 'made') return;
  if (!covers.has(id)) covers.set(id, (async () => { const f = await S.getFile('cover:' + id); return f ? URL.createObjectURL(f) : null; })());
  const u = await covers.get(id);
  if (u && box.isConnected) {
    const prog = box.querySelector('.prog');
    box.replaceChildren(h('img', { src: u, alt: '', decoding: 'async' }), ...(prog ? [prog] : []));
  } else if (!u) covers.delete(id);
}
function cover(id, box, eager, spineOnly = false) {
  const b = S.books.get(id);
  const pct = b && (b.opened || b.pct || b.done) ? pctOf(b) : 0;
  const prog = pct > 0 ? h('span', { class: 'prog' }, h('i', { style: `width:${pct}%` })) : null;
  box.replaceChildren(madeCoverEl(b), ...(prog ? [prog] : []));
  if (spineOnly || b?.cover?.mode === 'made') return;
  if (eager || !covObs) loadCover(id, box); else { box.dataset.cid = id; covObs.observe(box); }
}
const covCtx = () => ({ S, R, h, sheet, closeSheet, toast, lookupOn: lookupSetting, covers, library, madeCoverEl, makeOwnCover: async (id, force) => { const f = await S.file(id).catch(() => null); if (!f) return; const pdf = await openPdf(f, true).catch(() => null); if (!pdf) return; try { await makeCover(id, pdf, force); } finally { pdf.destroy?.(); } } });
async function makeCover(id, pdf, forceOwn = false) {
  const b = S.books.get(id);
  if (!forceOwn && b?.cover?.manual) return;
  if (pdf.epub) {
    if (pdf.cover) {
      await S.putFile('cover:' + id, new Blob([await pdf.cover.arrayBuffer()]));
      covers.delete(id);
      if (b && !b.cover?.manual) { b.cover = { mode: 'own', at: Date.now() }; S.save('books', id, b); }
    } else if (b && !b.cover?.manual) {
      getCov().then((C) => C.fetchCoverForBook(id, covCtx())).catch(() => {});
    }
    return;
  }
  const pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 360 / v0.width }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
  await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
  let keepOwn = forceOwn;
  if (!keepOwn && isBook(b)) {
    const tc = await pg.getTextContent().catch(() => null);
    const textLen = tc ? tc.items.reduce((s, it) => s + (it.str?.length || 0), 0) : 0;
    const C = await getCov();
    keepOwn = C.looksLikeCover(c, textLen);
  } else keepOwn = true;
  if (keepOwn) {
    const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', .82)); c.width = c.height = 0;
    await S.putFile('cover:' + id, bl); covers.delete(id);
    if (b && !b.cover?.manual) { b.cover = { mode: 'own', at: Date.now() }; S.save('books', id, b); }
  } else {
    c.width = c.height = 0;
    getCov().then((C) => C.fetchCoverForBook(id, covCtx())).catch(() => {});
  }
}
const mb = (n) => n < 1e5 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB', pctOf = (b) => b.done ? 100 : Math.floor((b.pct || 0) * 100);
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function reading() { // pages today and days in a row, over all devices
  const { sum, old } = Cloud.readDays(), on = (d) => sum[day(d)] || old[day(d)], d = new Date(); let row = 0; if (!on(d)) d.setDate(d.getDate() - 1); while (on(d)) { row++; d.setDate(d.getDate() - 1); } const n = sum[day()] || 0; return { today: n > 0 ? Math.max(1, Math.round(n)) : 0, row };
}
const LV = { sort: 'title', kind: '', shelf: '', topic: '', col: '', q: '', view: 'shelf', sortMe: 0 }; try { const saved = JSON.parse(localStorage.getItem('ns-view') || '{}'); Object.assign(LV, saved, { q: '' }); if (!saved.sortMe && LV.sort === 'opened') LV.sort = 'title'; } catch { /* defaults */ }
const setLV = (k, v) => { if (k === 'kind' && LV.kind !== v) { LV.shelf = ''; LV.topic = ''; } if (k === 'shelf' && LV.shelf !== v) { LV.topic = ''; LV.col = ''; } if (k === 'col' && v) { LV.shelf = ''; LV.topic = ''; } if (k === 'sort') LV.sortMe = 1; LV[k] = v; mem('ns-view', JSON.stringify({ sort: LV.sort, sortMe: LV.sortMe, kind: LV.kind, shelf: LV.shelf, topic: LV.topic, col: LV.col, view: LV.view })); library(true); };
const colCtx = () => ({ h, sheet, closeSheet, toast, syncSoon, onChange: () => library(true), onPick: (colId) => setLV('col', colId) });
let feed = [], libSig = '', bookRev = 0, pendingOpen = null, snapLibT = 0, gridMore = null; // new files in your Drive folders, not opened yet
const PAGE_TILES = 48;
const gridObs = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => {
  if (es.some((e) => e.isIntersecting) && gridMore) gridMore();
}, { rootMargin: '400px' }) : null;

function openOrQueue(id) { if (S.books.has(id)) openBook(id); else pendingOpen = id; }

function saveLibSnap(first, qList, shelves, groups) {
  clearTimeout(snapLibT);
  snapLibT = setTimeout(() => {
    try {
      if (!S.books.size) { localStorage.removeItem('ns-snap-lib'); return; }
      const top = [];
      for (const [n, l] of groups) {
        if (top.length >= 24) break;
        const take = l.slice(0, 24 - top.length).map(([id, b]) => [id, b.title, pctOf(b), b.opened || b.pct ? pctOf(b) + '%' : 'New', b.author || '', b.pages || 0, b.done ? 1 : 0]);
        if (take.length) top.push([n, l.length, take]);
      }
      const f = first ? [first[0], first[1].title, pctOf(first[1]), first[1].pos?.p || 1, first[1].pages] : null;
      const u = qList.slice(0, 12).map((id) => [id, S.books.get(id)?.title || '']);
      localStorage.setItem('ns-snap-lib', JSON.stringify({ v: 3, n: S.books.size, f, u, s: shelves.slice(0, 20), g: top }));
    } catch { /* ignore */ }
  }, 250);
}
function paintLibSnap() {
  let d; try { d = JSON.parse(localStorage.getItem('ns-snap-lib') || 'null'); } catch { return false; }
  if (!d || d.v !== 3 || !d.n) return false;
  $('#empty').hidden = true; $('#tools').hidden = false; $('#sort').value = LV.sort;
  if (d.f) {
    const [id, title, pct, p, pages] = d.f, cv = h('div', { class: 'cv' }, h('span', {}, title)), bar = h('i'); bar.style.width = pct + '%';
    $('#now').hidden = false;
    $('#now').replaceChildren(cv, h('span', {}, h('span', { class: 'dim' }, 'Continue reading'), h('b', {}, title), h('div', { class: 'bar' }, bar), h('span', { class: 'dim' }, `${pct}%, page ${p} of ${pages}`)));
    $('#now').onclick = () => openOrQueue(id);
  }
  if (d.u?.length) {
    $('#upnext').hidden = false;
    $('#upnext').replaceChildren(h('h2', {}, 'Up next'), h('div', { class: 'row' }, ...d.u.map(([id, t]) => h('button', { class: 'chip', onclick: () => openOrQueue(id) }, t))));
  }
  if (d.s?.length) {
    $('#shelves').hidden = false;
    $('#shelves').replaceChildren(...[['', 'All'], ...d.s].map(([k, n]) => h('button', { class: 'chip' + (LV.shelf === k ? ' on' : ''), onclick: () => setLV('shelf', k) }, n)));
  }
  $('#grid').classList.toggle('shelf', LV.view === 'shelf');
  const nodes = [];
  for (const [n, cnt, items] of d.g || []) {
    if (n) nodes.push(h('h2', {}, n, h('small', {}, ` ${cnt}`)));
    for (const [id, title, , note, author, pages, done] of items) {
      const fake = { title, author: author || '', pages: pages || 0 };
      nodes.push(h('div', { class: 'bk' + (done ? ' done-book' : ''), style: LV.view === 'shelf' ? spineStyle(fake) : '' }, h('button', { class: 'open', onclick: () => openOrQueue(id) }, h('div', { class: 'cv' }, madeCoverEl(fake)), h('b', {}, title)), h('div', { class: 'ft' }, h('span', {}, note), ib('more', 'Options for ' + title, () => { if (S.books.has(id)) bookSheet(id); }))));
    }
  }
  $('#grid').replaceChildren(...nodes);
  return true;
}

function syncBar() {
  if (impNow && impShow) { $('#sync').textContent = impNow; $('#sync').onclick = impShow; return; }
  const conn = File.cloud.connected(), left = [...S.books.values()].filter((b) => unsaved(b) && !b.drive.off).length, cut = !conn && (File.web ? File.cloud.linked() : !!Cloud.state.at);
  $('#sync').onclick = conn ? () => driveSheet() : () => connectSheet();
  $('#sync').textContent = cut ? (left ? `Tap to sync ${left}` : 'Tap to reconnect') : navigator.onLine === false ? 'Offline' : saving.size ? 'Saving…' : left ? `${left} waiting to save` : !conn ? 'Connect Drive' : Cloud.state.busy ? 'Syncing…' : Cloud.state.err ? 'Not synced' : Cloud.state.at ? 'Synced ' + ago(Cloud.state.at) : 'Drive connected';
}
function library(force) {
  syncBar();
  const qList = queue(), t = reading(), wList = Object.values(Cloud.wish()).sort((a, b) => (b.updated || 0) - (a.updated || 0)), rtMap = Cloud.ratings(), cols = Col.allCollections();
  if (LV.col && !cols.some((c) => c.id === LV.col)) LV.col = '';
  const sig = `${LV.sort}|${LV.kind}|${LV.shelf}|${LV.topic}|${LV.col}|${LV.q}|${LV.view}|${cols.map((c) => c.id + ':' + (c.books?.length || 0) + ':' + (c.goal || 0)).join(',')}|${t.today}|${t.row}|${qList.join(',')}|${wList.length}:${wList[0]?.id || ''}|${Object.keys(rtMap).length}|${feed.length}|${S.books.size}|${[...saving.keys()].join()}|${bookRev}|${folders().map((f) => f.uri).join()}|${S.booted ? 1 : 0}`;
  if (!force && sig === libSig) return;
  libSig = sig; if (S.booted) widgetsSoon();
  const list = [...S.books].sort((a, b) => (b[1].opened || b[1].added) - (a[1].opened || a[1].added)); $('#empty').hidden = list.length > 0 || !S.booted;
  const first = list.find(([, b]) => b.opened && !b.done); // what is finished is not to be continued
  $('#now').hidden = !first;
  if (first) {
    const [id, b] = first, cv = h('div', { class: 'cv' }), bar = h('i'); bar.style.width = pctOf(b) + '%';
    $('#now').replaceChildren(cv, h('span', {}, h('span', { class: 'dim' }, 'Continue reading'), h('b', {}, b.title), h('div', { class: 'bar' }, bar), h('span', { class: 'dim' }, `${pctOf(b)}%, page ${b.pos?.p || 1} of ${b.pages}`), t.today || t.row > 1 ? h('span', { class: 'dim', style: 'display:block;margin-top:4px' }, [t.today ? `${span(t.today)} today` : '', t.row > 1 ? `${t.row} days in a row` : ''].filter(Boolean).join(', ')) : null));
    $('#now').onclick = () => openBook(id, null, false, cv); cover(id, cv, true);
  }
  $('#upnext').hidden = !qList.length;
  if (qList.length) $('#upnext').replaceChildren(h('h2', {}, 'Up next'), h('div', { class: 'row' }, ...qList.map((id) => h('button', { class: 'chip', onclick: () => openBook(id) }, S.books.get(id).title))));
  const wWant = wList.filter((w) => w.st !== 'now' && w.st !== 'read'), plainT = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), over = new Set([...S.books.values()].filter((b) => b.done).map((b) => plainT(b.title))), wNow = wList.filter((w) => w.st === 'now' && !over.has(plainT(w.title))), wShow = wWant.length ? wWant : wNow, wName = wWant.length ? 'Want to read' : 'Reading'; $('#wishline').hidden = !wShow.length;
  if (wShow.length) {
    $('#wishline').textContent = wShow.length === 1 ? `${wName}: ${wShow[0].title}` : `${wName}: ${wShow[0].title} + ${wShow.length - 1} more`;
    $('#wishline').onclick = () => openDiscoverSheet('mine');
  }
  const kindsPresent = KINDS.filter((k) => list.some(([, b]) => kindOf(b) === k));
  if (LV.kind && !kindsPresent.includes(LV.kind)) { LV.kind = ''; LV.shelf = ''; LV.topic = ''; }
  $('#kinds').hidden = kindsPresent.length < 2;
  if (kindsPresent.length >= 2) $('#kinds').replaceChildren(...['', ...kindsPresent].map((k) => h('button', { class: 'chip' + (LV.kind === k ? ' on' : ''), onclick: () => setLV('kind', k) }, k ? KIND_LABEL[k] : 'All')));
  const byKind = LV.kind ? list.filter(([, b]) => kindOf(b) === LV.kind) : list;
  const dirMap = Dirs.present(byKind); if (!LV.kind) for (const f of folders()) { const k = idFor(f.uri); if (!dirMap.has(k)) dirMap.set(k, { k, n: f.name || 'Folder', subs: new Set() }); } // an empty folder stays in sight, so that it can be removed
  const dirs = Dirs.sortDirs([...dirMap.values()]), keyOfBook = (b) => b.dir?.k || Dirs.OTHER; if (dirs.length && byKind.some(([, b]) => !b.dir?.k)) dirs.push({ k: Dirs.OTHER, n: Dirs.OTHER_NAME, subs: new Set() });
  if (LV.shelf && !dirs.some((d) => d.k === LV.shelf)) { LV.shelf = ''; LV.topic = ''; }
  const activeCol = LV.col ? cols.find((c) => c.id === LV.col) : null;
  $('#tools').hidden = !list.length; $('#sort').value = LV.sort; $('#shelves').hidden = !dirs.length && !cols.length && !list.length;
  document.querySelectorAll('#viewTog button').forEach((x) => x.classList.toggle('on', x.dataset.v === LV.view));
  $('#grid').classList.toggle('shelf', LV.view === 'shelf');
  const colChips = cols.map((c) => h('button', { class: 'chip' + (LV.col === c.id ? ' on' : ''), onclick: () => setLV('col', LV.col === c.id ? '' : c.id) }, LV.col === c.id ? `${c.name} ×` : c.name));
  const manageColBtn = list.length ? [h('button', { class: 'chip', onclick: () => Col.collectionSheet(colCtx()) }, cols.length ? 'Collections' : '+ Collection')] : [];
  const holdable = (el, k, sub) => k === Dirs.OTHER ? el : Dirs.onHold(el, () => Dirs.folderSheet(dirCtx, k, sub));
  $('#shelves').replaceChildren(h('button', { class: 'chip' + (!LV.col && !LV.shelf ? ' on' : ''), onclick: () => { LV.col = ''; setLV('shelf', ''); } }, 'All'), ...dirs.map((d) => holdable(h('button', { class: 'chip' + (!LV.col && LV.shelf === d.k ? ' on' : ''), onclick: () => { LV.col = ''; setLV('shelf', d.k); } }, d.n), d.k)), ...colChips, ...manageColBtn);
  const inDir = !LV.col && LV.shelf ? dirs.find((d) => d.k === LV.shelf) : null, topics = inDir ? [...inDir.subs].filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
  if (LV.topic && !topics.includes(LV.topic)) LV.topic = '';
  const subRow = !!topics.length && inDir.subs.size > 1; $('#topics').hidden = !subRow;
  if (subRow) $('#topics').replaceChildren(...['', ...topics].map((x) => { const e = h('button', { class: 'chip' + (LV.topic === x ? ' on' : ''), onclick: () => setLV('topic', x) }, x || 'All'); return x ? holdable(e, inDir.k, x) : e; }));
  const q = LV.q.toLowerCase(), by = { opened: () => 0, title: (a, b) => a[1].title.localeCompare(b[1].title, undefined, { numeric: true }), added: (a, b) => b[1].added - a[1].added, left: (a, b) => (pctOf(a[1]) === 100) - (pctOf(b[1]) === 100) || pctOf(b[1]) - pctOf(a[1]) }[LV.sort] || (() => 0);
  const pool = activeCol ? Col.booksInCollection(activeCol.id, S.books).filter(([, b]) => !LV.kind || kindOf(b) === LV.kind) : byKind;
  const shown = pool.filter(([, b]) => (activeCol || !LV.shelf || keyOfBook(b) === LV.shelf) && (activeCol || !LV.topic || b.dir?.s === LV.topic) && (!q || `${b.title} ${b.dir?.n || ''} ${b.dir?.s || ''} ${b.shelf || ''} ${b.field || ''} ${b.topic || ''}`.toLowerCase().includes(q))).sort(by);
  const isShelf = LV.view === 'shelf';
  const tileOf = ([id, b]) => {
    const cv = h('div', { class: 'cv' }); cover(id, cv, false, isShelf);
    const baseNote = saving.has(id) ? 'Saving…' : b.missing ? 'Not in Drive any more' : !b.drive?.sha ? 'Not downloaded yet' : unsaved(b) && !b.drive.off ? 'Waiting to save' : b.opened || b.pct ? pctOf(b) + '%' : 'New';
    const rt = rtMap[id];
    const note = rt?.v ? `${baseNote} · ★ ${Number(rt.v).toFixed(1)}` : baseNote;
    return h('div', { class: 'bk' + (b.done ? ' done-book' : ''), 'data-bid': id, style: isShelf ? spineStyle(b) : '' }, h('button', { class: 'open', onclick: () => openBook(id, null, false, cv) }, cv, h('b', {}, b.title)), h('div', { class: 'ft' }, h('span', {}, note), ib('more', 'Options for ' + b.title, () => bookSheet(id))));
  };
  const parts = (d) => { // one heading per folder, and one per subfolder
    const subs = [...d.subs].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); if (d.k === Dirs.OTHER || !subs.some(Boolean)) return [{ d, s: '', n: d.n }];
    return subs.map((x) => ({ d, s: x, n: x ? `${d.n} › ${x}` : d.n }));
  }, inPart = (g, b) => keyOfBook(b) === g.d.k && (!g.d.subs.size || (b.dir?.s || '') === g.s);
  const sections = activeCol || q || LV.topic ? [] : inDir ? parts(inDir) : dirs, heads = sections.flatMap((d) => d.d ? [d] : parts(d)), doneL = shown.filter(([, b]) => b.done);
  const groups = activeCol ? [[activeCol.name, shown]] : (inDir ? heads.length > 1 : !q && (heads.length || doneL.length))
    ? [...(heads.length ? heads : [null]).map((g) => [g?.n || '', shown.filter(([, b]) => !b.done && (!g || inPart(g, b))), g]).filter(([, l]) => l.length), ...(doneL.length ? [['Finished', doneL]] : [])]
    : [['', shown]];
  const flat = [];
  for (const [n, l, g] of groups) { if (n) flat.push({ h: n, c: l.length, g, colId: activeCol ? activeCol.id : '' }); for (const x of l) flat.push({ b: x }); }
  let at = 0; gridObs?.disconnect(); gridMore = null;
  const grid = $('#grid'), sent = h('div', { style: 'grid-column:1/-1;height:1px' });
  const renderChunk = (firstBatch) => {
    const frag = document.createDocumentFragment();
    let n = 0;
    while (at < flat.length && n < PAGE_TILES) {
      const it = flat[at++];
      if (it.h) {
        const prog = it.colId ? Col.collectionProgress(it.colId, S.books) : it.g ? Col.progressOf(byKind.filter(([, b]) => inPart(it.g, b))) : {};
        const e = h('h2', {}, it.h, h('small', {}, ` ${it.c}`), Col.colBar(prog)); frag.append(it.g ? holdable(e, it.g.d.k, it.g.s) : e);
      }
      else { frag.append(tileOf(it.b)); n++; }
    }
    if (firstBatch) grid.replaceChildren(frag); else { sent.remove(); grid.append(frag); }
    if (at < flat.length && gridObs) { grid.append(sent); gridObs.observe(sent); } else gridMore = null;
  };
  gridMore = () => renderChunk(false);
  renderChunk(true);
  if (list.length && !shown.length) {
    if (LV.q) grid.append(h('div', { style: 'grid-column:1/-1;margin-top:8px' },
      h('p', { class: 'dim', style: 'margin:0 0 10px' }, `No book in your library matches “${LV.q}”.`),
      h('button', { class: 'btn', onclick: () => openDiscoverSheet('books', LV.q) }, `Search all books for “${LV.q}”`)));
    else grid.append(h('p', { class: 'dim', style: 'grid-column:1/-1' }, inDir ? 'No books in this folder yet.' : 'No book matches.'));
  } else if (LV.q && shown.length) {
    grid.append(h('button', { class: 'chip', style: 'grid-column:1/-1;margin-top:8px;justify-self:start', onclick: () => openDiscoverSheet('books', LV.q) }, `Search all books for “${LV.q}”`));
  }
  if (!LV.q && !LV.shelf && !LV.kind) saveLibSnap(first, qList, dirs.map((d) => [d.k, d.n]), groups);
  const news = feed.filter((f) => !S.books.has(idFor(f.uri)) && !Dirs.gone(f.dir)); $('#feed').hidden = !news.length;
  $('#feed').replaceChildren(h('h2', {}, 'New in your Drive folders'), ...news.slice(0, 5).map((f) => h('button', { class: 'it', onclick: () => openFile(f) }, f.name)), ...(news.length > 5 ? [h('button', { class: 'chip', style: 'margin-top:12px', onclick: () => fileSheet('*') }, `See all ${news.length}`)] : []));
}
$('#sort').onchange = (e) => setLV('sort', e.target.value); $('#find').oninput = (e) => setLV('q', e.target.value.trim());
$('#viewTog').onclick = (e) => { const v = e.target.dataset?.v; if (v && v !== LV.view) setLV('view', v); };

function openExternal(u) {
  const s = String(u || ''); if (!s.startsWith('https://')) return;
  File.web ? window.open(s, '_blank', 'noopener') : location.assign(s);
}
const discCtx = () => ({ openBook, setBack: (f) => { sheetBack = f; }, S, Cloud, h, sheet, closeSheet, toast, openLink, openExternal, lookupOn: lookupSetting, syncSoon, refreshLib: () => library(true), isBook, kindOf, categoryOf });
async function openDiscoverSheet(tab = 'foryou', q = '') {
  const D = await getDisc();
  D.openDiscover(discCtx(), tab, q);
}

async function pinHome(id) {
  let b64 = ''; try { const f = await S.getFile('cover:' + id); if (f) b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); }); } catch { /* the plain colour */ }
  if (!Native.pin(id, S.books.get(id).title, b64)) toast('This home screen does not take buttons from apps');
}
window.__goBook = (id) => { closeSheet(); window.__learn?.close(); window.__news?.close(); if (R.id === id) return; if (!S.books.has(id)) return toast('That book is no longer in the library'); if (R.id) closeBook(true); openBook(id); };
function bookSheet(id) {
  const b = S.books.get(id), initKind = kindOf(b), t = h('input', { value: b.title, 'aria-label': 'Title' });
  const kindSel = b.web ? null : h('select', { 'aria-label': 'Kind' }, h('option', { value: 'book' }, 'Book'), h('option', { value: 'paper' }, 'Research paper'), h('option', { value: 'document' }, 'Document'));
  if (kindSel) kindSel.value = initKind;
  const catLabel = h('div', { class: 'lab' }, initKind === 'paper' ? 'Field' : initKind === 'document' ? 'Type' : 'Shelf');
  const shelf = h('input', { value: categoryOf(b), placeholder: initKind === 'paper' ? 'For example: Finance' : initKind === 'document' ? 'For example: Manuals' : 'For example: Finance', 'aria-label': 'Shelf', maxLength: 40 }); shelf.setAttribute('list', 'shelfs');
  const topicLab = h('div', { class: 'lab', hidden: initKind === 'document' }, 'Topic');
  const topic = h('input', { value: b.topic || '', placeholder: 'For example: Investing', 'aria-label': 'Topic', maxLength: 40, hidden: initKind === 'document' }); topic.setAttribute('list', 'topics-dl');
  const names = h('datalist', { id: 'shelfs' }, ...[...new Set([...S.books.values()].map((x) => categoryOf(x)).filter(Boolean))].map((x) => h('option', { value: x })));
  const tNames = h('datalist', { id: 'topics-dl' });
  const fillLists = (SR) => {
    const k = kindSel ? kindSel.value : initKind;
    catLabel.textContent = k === 'paper' ? 'Field' : k === 'document' ? 'Type' : 'Shelf';
    shelf.placeholder = k === 'paper' ? 'For example: AI and computing' : k === 'document' ? 'For example: Manuals' : 'For example: Finance';
    topicLab.hidden = topic.hidden = k === 'document';
    const baseS = SR ? (k === 'paper' ? SR.PAPER_FIELDS : k === 'document' ? SR.DOC_TYPES : SR.BOOK_SHELVES) : [];
    const curS = [...S.books.values()].filter((x) => kindOf(x) === k).map((x) => categoryOf(x)).filter(Boolean);
    names.replaceChildren(...[...new Set([...baseS, ...curS])].map((x) => h('option', { value: x })));
    const sv = shelf.value.trim();
    const baseT = SR ? (k === 'paper' ? (SR.PAPER_TOPICS[sv] || []) : (SR.TOPICS[sv] || [])) : [];
    const curT = [...S.books.values()].filter((x) => kindOf(x) === k && (!sv || categoryOf(x) === sv)).map((x) => x.topic).filter(Boolean);
    tNames.replaceChildren(...[...new Set([...baseT, ...curT])].map((x) => h('option', { value: x })));
  };
  let srMod = null;
  getSorter().then((SR) => { srMod = SR; if (names.isConnected) fillLists(SR); }).catch(() => {});
  if (kindSel) kindSel.onchange = () => fillLists(srMod);
  shelf.oninput = () => fillLists(srMod);
  const risk = atRisk(id, b), wide = 'width:100%;margin-top:10px';
  const del = h('button', { class: 'btn q', style: wide, onclick: () => {
    if (!del.dataset.sure) { del.dataset.sure = 1; del.classList.add('bad'); del.textContent = risk ? 'Some of your notes may NOT be in the file. Tap again to lose them' : b.drive.off === 'app' ? 'Tap again: deletes it, it is kept only in Nightstand' : 'Tap again: removes it here and on your other devices. The file stays'; return; }
    onClose = null; closeSheet(); const ql = queue(); if (ql.includes(id)) setQueue(ql.filter((x) => x !== id)); S.removeBook(id).then(() => library(true)); } }, 'Remove from library');
  const qBtn = h('button', { class: 'btn q', style: wide, onclick: () => { const ql = queue(), on = ql.includes(id); setQueue(on ? ql.filter((x) => x !== id) : [...ql, id]); qBtn.textContent = on ? 'Add to Up next' : 'Remove from Up next'; library(true); } }, inQueue(id) ? 'Remove from Up next' : 'Add to Up next');
  const isRealBook = isBook(b);
  const rt0 = Cloud.ratings()[id];
  const ratText = (r) => r?.v ? `★ ${Number(r.v).toFixed(1)}${r.n ? ` (${Number(r.n).toLocaleString()} ratings)` : ''} · ${r.src || 'Open Library'}` : '';
  const ratLine = isRealBook ? h('p', { class: 'dim', style: 'margin:6px 0 0', hidden: !rt0?.v }, ratText(rt0)) : null;
  const grBtn = isRealBook ? h('button', { class: 'btn q', style: wide, onclick: () => openExternal('https://www.goodreads.com/search?q=' + encodeURIComponent(b.title)) }, 'See on Goodreads') : null;
  sheet('Book', h('div', { class: 'lab' }, 'Title'), t, kindSel ? h('div', { class: 'lab' }, 'Kind') : null, kindSel, catLabel, shelf, names, topicLab, topic, tNames, h('p', { class: 'dim' }, `${b.pages} pages, ${mb(b.size)}. ${driveNote(b)}`), ratLine,
    unsaved(b) && !['readonly', 'text'].includes(b.drive.off) ? h('button', { class: 'btn', style: 'width:100%', onclick: () => { closeSheet(); saveDrive(id, true); } }, 'Save in the file now') : null,
    b.drive.off === 'readonly' && File.cloud.connected() ? h('button', { class: 'btn', style: wide, onclick: () => { closeSheet(); copyToDrive(id); } }, 'Save a copy in my Drive') : null,
    isRealBook ? h('button', { class: 'btn q', style: wide, onclick: () => { closeSheet(); findRightName(id, true); } }, 'Find the right name') : null,
    isRealBook ? h('button', { class: 'btn q', style: wide, onclick: () => { closeSheet(); getCov().then((C) => C.openCoverPicker(id, covCtx())); } }, 'Change cover') : null,
    grBtn,
    qBtn,
    h('button', { class: 'btn q', style: wide, onclick: () => { closeSheet(); Col.collectionSheet(colCtx(), id); } }, 'Shelf collections'),
    h('button', { class: 'btn q', style: wide, onclick: () => { closeSheet(); openBookMap(id); } }, 'Book in 5 minutes'),
    b.web ? h('button', { class: 'btn q', style: wide, onclick: () => openExternal(b.web) }, 'Open the web page') : null,
    b.web ? h('button', { class: 'btn q', style: wide, onclick: async (e) => { const x = e.target; x.disabled = true; x.textContent = 'Looking for the blog…'; try { x.textContent = 'Following ' + await More.follow(more, new URL(b.web).origin); More.checkFeeds(more, true); } catch { x.textContent = 'This site has no list of posts to follow'; } } }, 'Follow this writer') : null,
    window.Native?.pin ? h('button', { class: 'btn q', style: wide, onclick: () => pinHome(id) }, 'Put on the home screen') : null,
    !b.done ? (() => { const x = h('button', { class: 'btn q', style: wide, onclick: () => {
      if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Tap again to mark it as read'; return; }
      leaveQueue(id); Cloud.noteRead(id, (e) => { e.d = Date.now(); e.t = b.title; e.k = b.web ? 'a' : 'b'; e.kind = kindOf(b); }); Object.assign(b, { done: true, doneAt: Date.now(), pct: 1, posAt: Date.now() }); S.save('books', id, b); closeSheet(); library(true); toast('Marked as read');
    } }, 'Mark as read'); return x; })() : null,
    b.done ? h('button', { class: 'btn q', style: wide, onclick: () => { Object.assign(b, { pos: { p: 1, o: 0 }, pct: 0, done: false, doneAt: Date.now(), posAt: Date.now() }); S.save('books', id, b); closeSheet(); openBook(id); } }, 'Read again') : null,
    h('button', { class: 'btn q', style: wide, onclick: () => { closeSheet(); backupSheet(id); } }, 'Earlier notes'),
    h('button', { class: 'btn q', style: wide, onclick: () => { closeSheet(); Dirs.exportBooks(dirCtx, [id], b.title); } }, 'Export this book'), del);
  if (isRealBook && !rt0 && lookupSetting() && navigator.onLine !== false) {
    getDisc().then((D) => D.lookupRating(id, b, discCtx())).then((r) => {
      if (r?.v && ratLine?.isConnected) { ratLine.textContent = ratText(r); ratLine.hidden = false; }
    }).catch(() => {});
  }
  onClose = () => {
    const v = t.value.trim() || b.title, newK = kindSel ? kindSel.value : initKind, f = shelf.value.trim(), tp = newK === 'document' ? '' : topic.value.trim();
    const oldCat = categoryOf(b);
    if (v !== b.title || newK !== initKind || f !== oldCat || tp !== (b.topic || '')) {
      if (v !== b.title) b.nameKeep = 1;
      if (newK !== initKind) { b.kind = newK; b.kindBy = 'me'; }
      if (f !== oldCat || tp !== (b.topic || '')) b.shelfBy = 'me';
      b.title = v;
      if (newK === 'paper') { b.shelf = 'Research papers'; b.field = f || undefined; b.topic = tp || undefined; }
      else if (newK === 'document') { b.shelf = f || undefined; b.field = undefined; b.topic = undefined; }
      else { b.shelf = f || undefined; b.field = undefined; b.topic = tp || undefined; }
      b.metaAt = Date.now(); S.save('books', id, b); library(true);
    }
  };
}
const atRisk = (id, b) => (unsaved(b) || !!b.drive?.off || !b.drive?.sha) && S.marksOf(id).some((m) => m.t !== 'bm');
async function backupSheet(id) {
  const l = (await S.backups(id)).slice().reverse(), b = S.books.get(id);
  sheet('Earlier notes', h('p', { class: 'dim' }, l.length ? 'Each time notes are saved, their state is kept here. Putting one back replaces the notes you have now.' : 'Nothing yet. A state is kept each time your notes are saved in the file.'), ...l.map((x) => { const n = x.list.filter((m) => m.t !== 'bm').length; const e = h('button', { class: 'it', onclick: async () => {
    if (!e.dataset.sure) { e.dataset.sure = 1; e.append(h('b', { style: 'display:block' }, 'Tap again to put this back')); return; } closeSheet();
    await S.backup(id, snap(id)); const keep = new Set(x.list.map((m) => m.id)); for (const m of S.marksOf(id)) if (!keep.has(m.id)) await S.remove('marks', m.id); for (const { id: k, ...m } of x.list) await S.save('marks', k, { ...m, book: id }); toast('Notes put back'); if (!b.drive.off) saveDrive(id); } }, new Date(x.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }), h('br'), h('small', {}, `${n} ${n === 1 ? 'note or highlight' : 'notes and highlights'}`)); return e; }));
}
const snap = (id) => S.marksOf(id).map(({ book, ...m }) => m);
$('#add').onclick = () => fileSheet();

/* ---------- Correct book names ---------- */
async function renameBook(id, newLabel) {
  const b = S.books.get(id); if (!b) return id;
  if (saving.has(id)) { toast('Wait for saving to finish before renaming'); return id; }
  const { safeFileName } = await getNamer();
  const label = newLabel.trim(); if (!label) return id;
  const newFile = safeFileName(label, b.drive?.title || b.title);
  b.title = label; b.metaAt = Date.now(); b.nameKeep = 1;
  if (b.drive?.uri && !File.isLocal(b.drive.uri) && b.drive.off !== 'readonly') {
    try {
      const m = await File.rename(b.drive.uri, newFile);
      if (m.uri && m.uri !== b.drive.uri) {
        const to = idFor(m.uri), f = await S.getFile(id), cv = await S.getFile('cover:' + id);
        if (f) await S.putFile(to, f); if (cv) await S.putFile('cover:' + to, cv);
        await S.save0('books', to, { ...b, drive: { ...b.drive, uri: m.uri, title: m.name || newFile, mod: m.mod || b.drive.mod } }, true);
        mem('ns-moved', JSON.stringify({ ...moved(), [id]: to }));
        await adopt(id, to);
        library(true); syncSoon(); toast('Renamed to ' + label); return to;
      }
      b.drive.title = m.name || newFile; if (m.mod) b.drive.mod = m.mod;
      await S.save('books', id, b); library(true); syncSoon(); toast('Renamed to ' + label);
      if (Object.keys(Cloud.wish()).length) getDisc().then((D) => D.matchWishOnImport(b, Cloud)).then((hit) => { if (hit) { library(true); syncSoon(); } }).catch(() => {});
      return id;
    } catch (e) {
      await S.save('books', id, b); library(true); syncSoon(); toast(File.why({ code: 'norename' })); return id;
    }
  }
  await S.save('books', id, b); library(true); syncSoon();
  toast(b.drive?.off === 'readonly' ? File.why({ code: 'norename' }) : 'Title updated');
  return id;
}

async function suggestName(id) {
  const b = S.books.get(id); if (!isBook(b)) return null;
  const f = await S.getFile(id); if (!f) return null;
  const N = await getNamer(); let pdf = null;
  try { pdf = await openPdf(f, true); return await N.findName(b, pdf, extractor(pdf)); } catch { return null; } finally { pdf?.destroy(); }
}

async function findRightName(id, loud) {
  const b = S.books.get(id); if (!b) return;
  if (loud) toast('Looking for the right name…');
  const sug = await suggestName(id);
  if (!sug) { if (loud) toast('No better name found for this file'); return; }
  if (!loud && (R.id !== id || !$('#sheet').hidden)) return;
  showRenameSheet(id, sug);
}

function showRenameSheet(id, sug) {
  const b = S.books.get(id); if (!b) return;
  const inp = h('input', { value: sug.label, 'aria-label': 'New book name', hidden: true, style: 'margin-top:10px' });
  const editBtn = h('button', { class: 'btn q grow', onclick: () => { inp.hidden = false; editBtn.hidden = true; inp.focus(); inp.select(); } }, 'Edit');
  sheet('Rename book?', h('p', { class: 'dim' }, `Currently: ${b.drive?.title || b.title}`), h('p', {}, h('b', {}, 'Rename to: '), sug.label),
    sug.offline ? h('p', { class: 'dim' }, 'Offline — found from the file itself.') : null, inp,
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', { class: 'btn grow', onclick: async () => { closeSheet(); await renameBook(id, inp.hidden ? sug.label : inp.value); } }, 'Rename'),
      editBtn,
      h('button', { class: 'btn q grow', onclick: () => { b.nameKeep = 1; b.metaAt = Date.now(); S.save('books', id, b); closeSheet(); } }, 'Keep')));
}

function bulkRenameSheet(items) {
  const checks = items.map((it) => ({ ...it, cb: h('input', { type: 'checkbox', checked: it.sure, 'aria-label': it.sug.label }) }));
  sheet('Rename messy book names?', h('p', { class: 'dim' }, 'Tick the books you want renamed. Unticked ones keep their current name.'),
    ...checks.map((it) => h('label', { class: 'it row', style: 'align-items:flex-start' }, it.cb, h('span', { class: 'grow' }, h('b', { style: 'display:block' }, it.sug.label), h('small', {}, `was: ${S.books.get(it.id)?.drive?.title || ''}${it.sure ? '' : ' (check this one)'}`)))),
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', { class: 'btn grow', onclick: async () => { closeSheet(); for (const it of checks) { if (it.cb.checked) await renameBook(it.id, it.sug.label); else { const b = S.books.get(it.id); if (b) { b.nameKeep = 1; b.metaAt = Date.now(); S.save('books', it.id, b); } } } } }, 'Rename selected'),
      h('button', { class: 'btn q grow', onclick: () => { for (const it of checks) { const b = S.books.get(it.id); if (b) { b.nameKeep = 1; b.metaAt = Date.now(); S.save('books', it.id, b); } } closeSheet(); } }, 'Keep all')));
}

/* ---------- files on this device, Drive and OneDrive ---------- */
const saving = new Set(), unsaved = (b) => !!b.drive && (b.chg || 0) > (b.drive.saved || 0);
// highlights that an older version wrote: Google Drive shows those pale (see annotate.js), so such a PDF is written once more, one at a time, while nothing is being read
const dull = (id, b) => b.drive?.saved && !b.drive.off && (b.drive.w || 1) < 2 && (b.size || 0) < 4e7 && /\.pdf$/i.test(b.drive.title || '') && S.marksOf(id).some((m) => m.t === 'hl' && !m.u), tried = new Set();
async function brighten() { if (importing || pushJob || saving.size || R.id || document.hidden || navigator.onLine === false) return; for (const [id, b] of S.books) if (!tried.has(id) && dull(id, b) && (File.cloud.connected() || !File.isDrive(b.drive.uri)) && await S.getFile(id)) { tried.add(id); return saveDrive(id, null); } }
const synced = () => File.cloud.connected() ? ' Your notes are kept in Nightstand and reach your other devices through your Drive.' : ' Your notes are kept in the app on this device only.';
const driveNote = (b) => `From ${b.site || (b.drive.place === 'this phone' ? 'this device' : b.drive.place)}. ` + (b.missing ? 'It is no longer there; this is the last copy.' : b.drive.off ? File.why({ code: b.drive.off }) + synced() : unsaved(b) ? 'Your latest changes are not in the file yet.' : 'Your changes are saved inside this file.');
const folders = () => (S.marks.get('cfg-folders')?.folders || []).filter((f) => !Dirs.removed(idFor(f.uri))), setFolders = (f) => S.save('marks', 'cfg-folders', { t: 'cfg', book: '-', folders: f });
const idFor = (uri) => { let a = 5381, b = 52711; for (let i = 0; i < uri.length; i++) { const c = uri.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; } return 'n-' + a.toString(36) + b.toString(36); };
let fRunN = 0;
function bgSection(reopen) {
  const bg = bgState(); if (!bg) return [];
  const out = [
    h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { Native.bgSet(!bg.on); setTimeout(reopen, 150); } }, bg.on ? 'Keep running in the background: on' : 'Keep running in the background: off'),
    h('p', { class: 'dim', style: 'font-size:13px;margin:6px 0 0' }, 'Keeps a small quiet notification and uses a little battery so your books stay in sync in the background.'),
  ];
  if (bg.on) {
    if (!bg.notif) out.push(h('p', { class: 'dim', style: 'font-size:13px;margin:4px 0 0' }, 'Notification permission was refused — Android may hide the status and stop sync sooner.'));
    if (!bg.battery) {
      out.push(h('p', { class: 'dim', style: 'font-size:13px;margin:4px 0 0' }, 'Battery optimisation is still on — Android may pause background sync.'));
      out.push(h('button', { class: 'chip', style: 'margin-top:6px', onclick: () => Native.bgBattery?.() }, 'Allow unrestricted battery'));
    }
    if (bg.samsung) out.push(h('p', { class: 'dim', style: 'font-size:13px;margin:4px 0 0' }, 'On Samsung, also add Nightstand to Battery → Background usage limits → Never sleeping apps.'));
    if (bg.samsung || !bg.notif || !bg.battery) out.push(h('button', { class: 'chip', style: 'margin-top:6px', onclick: () => Native.bgSettings?.() }, 'Open app settings'));
  }
  return out;
}
function connectSheet() {
  if (!File.cloud.ready()) return setupSheet();
  sheet('Google Drive', h('p', {}, Cloud.state.at ? 'Your Google Drive sign-in has ended. Connect again to carry on syncing. Books you have opened still work.' : 'Connect once, then open any book or document in your Drive. Your place, notes and shelves stay the same on every device.'), h('p', { class: 'dim' }, 'Books you open from this device are copied into a folder called Nightstand in your Drive. Google asks you to allow access to your Drive files. Nightstand talks to Google directly; nothing goes to anyone else. Google may say the app is not verified, because it is your own app: choose Advanced, then continue.'),
    h('button', { class: 'btn', style: 'width:100%;margin-top:8px', onclick: () => { closeSheet(); File.cloud.connect(); } }, 'Connect Google Drive'),
    h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: (e) => { const on = !lookupSetting(); lookupSetting(on); e.target.textContent = lookupText(); } }, lookupText()),
    ...bgSection(connectSheet));
  sheetKind = 'connect';
}
function setupSheet() { // only until a key is built in
  const i = h('input', { placeholder: '…apps.googleusercontent.com', 'aria-label': 'Google client ID', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, value: File.cloud.client() });
  sheet('One-time Google setup', h('p', {}, 'Google only lets an app into your Drive after you register it once, for free. The steps are in the project\'s README on GitHub. They end with a client ID. Paste it here.'), i, h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: () => { const v = i.value.trim(); if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) return toast('A client ID ends with .apps.googleusercontent.com'); File.cloud.setClient(v); connectSheet(); } }, 'Save'));
}
const phoneText = () => phoneSync() ? 'Books from this device: go to Drive' : 'Books from this device: stay here';
const lookupSetting = (v) => { if (v !== undefined) mem('ns-lookup', v ? 'yes' : 'no'); try { return localStorage.getItem('ns-lookup') !== 'no'; } catch { return true; } };
const lookupText = () => lookupSetting() ? 'Online lookups (Discover, ratings, names): on' : 'Online lookups (Discover, ratings, names): off';
const bgState = () => { try { return window.Native?.bgState ? JSON.parse(Native.bgState()) : null; } catch { return null; } };

function deviceRows(withRemove) {
  const ds = Cloud.devices(), me = ds[Cloud.device] || { ...Cloud.deviceInfo(), seen: Date.now() };
  const others = Object.entries(ds).filter(([id]) => id !== Cloud.device).sort((a, b) => (b[1].seen || 0) - (a[1].seen || 0));
  const label = (d) => d.name + (d.model && d.model !== d.name ? ` (${d.model})` : '') + (d.ver ? ` · v${d.ver}` : '');
  const stateOf = (d) => d.signedOut ? 'signed out' : d.seen ? 'active ' + ago(d.seen) : '';
  const rows = [h('div', { class: 'it' }, h('b', {}, 'This device'), h('br'), h('small', {}, label(me)))];
  for (const [id, d] of others) {
    rows.push(h('div', { class: 'it row' }, h('span', { class: 'grow' }, h('span', {}, d.name || d.model || 'Device'), h('br'), h('small', {}, [d.model && d.model !== d.name ? d.model : '', d.ver ? 'v' + d.ver : '', stateOf(d)].filter(Boolean).join(' · '))),
      withRemove ? h('button', { class: 'chip', onclick: async () => { await Cloud.removeDevice(id); syncSoon(); driveSheet(); } }, 'Remove') : null));
  }
  return { rows, others, me, stateOf };
}

function driveSheet() {
  const p = h('p', { class: 'dim' }, 'Connected'), left = [...S.books.values()].filter((b) => unsaved(b) && !b.drive.off).length; File.cloud.who().then((w) => { if (w) p.textContent = 'Connected as ' + w; }).catch(() => {});
  const out = h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: async () => {
    if (!out.dataset.sure) { out.dataset.sure = 1; out.classList.add('bad'); out.textContent = left ? `${left} waiting to save. Tap again to disconnect anyway` : 'Tap again to disconnect this device'; return; }
    out.disabled = true; out.textContent = 'Disconnecting…';
    await Cloud.signOut(); // best effort: mark this device signed out before dropping the token
    File.cloud.disconnect(); Cloud.forget(); feed = []; closeSheet(); library(true);
  } }, 'Disconnect');
  const { rows, others } = deviceRows(true);
  sheet('Google Drive', p, h('p', {}, Cloud.state.err ? File.why({ code: Cloud.state.err }) : Cloud.state.at ? `Library synced ${ago(Cloud.state.at)}.` : 'Not synced yet.', left ? ` ${left} ${left === 1 ? 'book has' : 'books have'} notes waiting to go into the file.` : ''),
    h('button', { class: 'btn', style: 'width:100%', onclick: () => { closeSheet(); toast('Syncing…'); syncNow(true); } }, 'Sync now'),
    h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => browseSheet() }, 'Browse my Drive'),
    h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: (e) => { const on = !phoneSync(); phoneSync(on ? 'yes' : 'no'); e.target.textContent = phoneText(); if (on) pushPhone(); } }, phoneText()),
    h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: (e) => { const on = !lookupSetting(); lookupSetting(on); e.target.textContent = lookupText(); } }, lookupText()),
    (() => {
      let autoOn = true; try { autoOn = localStorage.getItem('ns-folder-autosync') !== 'no'; } catch { /* default on */ }
      const txt = () => `Auto-import new files in imported folders: ${autoOn ? 'On' : 'Off'}`;
      return h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: async (e) => { autoOn = !autoOn; const m = await getFsync(); m.setAutoSyncEnabled(autoOn); e.target.textContent = txt(); if (autoOn) autoSync(); } }, txt());
    })(),
    ...bgSection(driveSheet),
    h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => safeSheet() }, 'Backups of the library'),
    h('div', { class: 'lab' }, 'Devices'), ...rows,
    others.length ? h('p', { class: 'dim', style: 'font-size:13px' }, 'Removing a device from this list does not sign it out. To revoke access, remove Nightstand in your Google Account\'s security page.') : null,
    out);
  sheetKind = 'drive';
}
async function safeSheet() { // the daily copies in Drive, and the way back to one of them
  const at = h('p', { class: 'dim', role: 'status' }, 'Looking in your Drive…'), out = h('div'), now = h('button', { class: 'btn q', style: 'width:100%;margin-top:12px', onclick: async () => { now.disabled = true; at.textContent = 'Saving…'; try { await Cloud.backup(); await list(); } catch (e) { at.textContent = File.why(e); } now.disabled = false; } }, 'Back up now');
  sheet('Backups', h('p', {}, 'Once a day, your marks, notes, bookmarks, places, shelves, goals and course progress are copied to the folder Nightstand / Backups in your Drive. The newest 30 are kept.'), at, out, now);
  const day = (n) => { const d = n.match(/(\d{4})-(\d\d)-(\d\d)(?: (\d\d)\.(\d\d))?/); return d ? new Date(d[1], d[2] - 1, d[3], d[4] || 0, d[5] || 0).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', ...(d[4] ? { hour: '2-digit', minute: '2-digit' } : {}) }) : n; };
  const list = async () => { const l = await Cloud.backups(); if (!out.isConnected) return; at.textContent = l.length ? 'Tap a day to bring it back. What you added since then stays.' : 'No backup yet. The first one is made at the next sync.';
    out.replaceChildren(...l.map((f) => { const b = h('button', { class: 'it', onclick: async () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.append(h('b', { style: 'display:block' }, 'Tap again to bring this back')); return; }
      for (const x of out.children) x.disabled = true; now.disabled = true; at.textContent = 'Bringing it back…';
      try { const r = await Cloud.restore(f.id); closeSheet(); library(true); toast(`Back as it was: ${r.books} ${r.books === 1 ? 'book' : 'books'}, ${r.marks} ${r.marks === 1 ? 'mark' : 'marks'}${r.synced ? '' : '. Your other device gets it at the next sync.'}`); } catch (e) { at.textContent = File.why(e); for (const x of out.children) x.disabled = false; now.disabled = false; } } }, day(f.name), h('br'), h('small', {}, mb(f.size))); return b; })); };
  list().catch((e) => { at.textContent = File.why(e); });
}
/* any file in Drive: folders, shared files, newest files, or a search over everything */
const VIEWS = [['my', 'My Drive'], ['shared', 'Shared with me'], ['recent', 'Recent']];
function browseSheet(o = {}) {
  if (!File.cloud.connected()) return connectSheet(); const { view = 'my', path = [], q = '' } = o, run = ++fRunN, st = h('p', { class: 'dim', role: 'status' }, 'Loading…'), out = h('div'), at = path.at(-1), more = h('button', { class: 'chip', style: 'margin-top:12px', hidden: true }, 'Show more');
  const tag = (f) => f.kind === 'folder' ? 'Folder' : f.kind === 'no' ? 'Cannot be read here' : [f.kind === 'make' ? 'Opens as PDF' : (f.name.match(/\.(\w{2,4})$/)?.[1] || 'PDF').toUpperCase(), f.size ? mb(f.size) : '', S.books.has(idFor(f.uri)) ? 'In your library' : ''].filter(Boolean).join(', ');
  sheet('Google Drive', h('input', { type: 'search', placeholder: 'Search all of Drive', value: q, enterKeyHint: 'search', 'aria-label': 'Search all of Drive', style: 'margin-top:12px', onkeydown: (e) => { if (e.key === 'Enter') browseSheet({ view, q: e.target.value.trim() }); } }),
    h('div', { class: 'seg', style: 'margin-top:12px' }, ...VIEWS.map(([k, l]) => h('button', { class: k === view && !q ? 'on' : '', onclick: () => browseSheet({ view: k }) }, l))),
    at || q ? h('button', { class: 'it', onclick: () => browseSheet(q ? { view } : { view, path: path.slice(0, -1) }) }, '← ' + (q ? 'Back' : at.name)) : null,
    at ? h('button', { class: 'btn', style: 'width:100%;margin-top:12px', onclick: () => { closeSheet(); addFolder(at.uri, at.name); } }, folders().some((f) => f.uri === at.uri) ? 'Look for new books in this folder' : 'Import this folder') : null, st, out, more);
  const load = (page) => File.cloud.browse({ view, q, page, parent: at?.id }).then((r) => {
    if (run !== fRunN) return; st.textContent = r.files.length || page ? '' : q ? 'Nothing found.' : 'Nothing here.'; more.hidden = !r.next; more.onclick = () => { more.hidden = true; st.textContent = 'Loading…'; load(r.next); };
    out.append(...r.files.map((f) => h('button', { class: 'it' + (f.kind === 'no' ? ' dim' : ''), disabled: f.kind === 'no', onclick: () => { if (f.kind === 'folder') return browseSheet({ view, path: [...path, f] }); closeSheet(); openFile(f); } }, f.name, h('br'), h('small', {}, tag(f)))));
  }, (e) => { if (run === fRunN) st.textContent = File.why(e); }); load();
}
// import and export, behind one button: three ways in, your folders, and the way out again
const impRow = (ic, title, sub, onclick) => h('button', { class: 'imp', onclick }, icon(ic), h('span', { class: 'grow' }, h('b', {}, title), h('small', {}, sub)), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));
function fileSheet(at = null, out = false) {
  if (at) return filesSheet(at === '*' ? null : at);
  const fs = folders(), conn = File.cloud.connected(), tab = (on, l) => h('button', { class: on === out ? 'on' : '', 'aria-pressed': String(on === out), onclick: () => { if (on !== out) fileSheet(null, on); } }, l), seg = h('div', { class: 'seg', style: 'margin-top:12px' }, tab(false, 'Import'), tab(true, 'Export'));
  if (out) return sheet('Import and export', seg, ...Dirs.exportRows(dirCtx), conn ? impRow('drive', 'Backups of the library', 'Marks, places and shelves, kept in your Drive', () => safeSheet()) : null);
  sheet('Import and export', seg, h('div', { class: 'imps' },
    impRow('folder', 'A whole folder', 'Every book inside. New ones follow by themselves', pickFolder),
    impRow('file', 'Files from this device', 'PDF, EPUB, text or ZIP, one or many', async () => { const l = await File.pick(false).catch((e) => { toast(File.why(e)); return []; }); if (!l.length) return; closeSheet(); l.length === 1 ? openFile(l[0]) : importMany(l); }),
    impRow('drive', conn ? 'Google Drive' : 'Connect Google Drive', conn ? 'Choose a file or a folder' : 'Books and notes on every device', () => browseSheet()),
    File.web ? null : impRow('link', 'An article or blog', 'From its link', () => linkSheet()),
    File.web ? null : impRow('feed', 'Writers you follow', 'Blogs and newsletters', () => More.feedSheet(more))),
  ...(fs.length ? [h('div', { class: 'open-sec' }, 'Your folders'), ...fs.map((f) => { const n = Dirs.booksIn(idFor(f.uri)).length; return Dirs.onHold(impRow('folder', f.name, `${n} ${n === 1 ? 'book' : 'books'}${f.auto ? '' : ', new ones do not come in by themselves'}`, () => fileSheet(f.uri)), () => Dirs.folderSheet(dirCtx, idFor(f.uri))); }), h('p', { class: 'dim', style: 'font-size:13px' }, 'Tap a folder to see its files. Hold it to remove it.')] : []));
}
function filesSheet(at) { // the files of one saved folder, or of all of them
  const fs = folders().filter((f) => (!at || f.uri === at) && (!File.isDrive(f.uri) || File.cloud.connected())), run = ++fRunN, st = h('p', { class: 'dim', role: 'status', style: 'margin:8px 0 4px;font-size:13.5px' }), out = h('div', {}), all = [];
  const box = h('input', { type: 'search', placeholder: 'Find a file', 'aria-label': 'Find a file in your folders', style: 'margin-top:10px', oninput: () => draw() });
  const extOf = (name) => { const m = String(name || '').match(/\.([a-z0-9]{2,5})$/i); return m ? m[1].toUpperCase() : 'FILE'; };
  const cleanName = (name) => String(name || '').replace(/\.(pdf|epub|docx?|txt|zip)$/i, '').replace(/[_]+/g, ' ').trim() || name;
  const draw = () => {
    const t = box.value.trim().toLowerCase(), l = all.filter((f) => (f.name || '').toLowerCase().includes(t)).sort((x, y) => y.mod - x.mod);
    out.replaceChildren(...l.slice(0, 200).map((f) => h('button', { class: 'open-file', onclick: () => { closeSheet(); openFile(f); } },
      h('span', { class: 'open-ext' }, extOf(f.name)),
      h('span', { class: 'open-fname' }, cleanName(f.name)),
      f.size ? h('span', { class: 'open-fsize' }, mb(f.size)) : null)));
    if (!l.length && !st.textContent) out.append(h('p', { class: 'dim', style: 'font-size:14px;margin:8px 0' }, t ? 'No matching files.' : 'No books in this folder yet.'));
  };
  sheet(at && fs[0] ? fs[0].name : 'Files in your folders', h('button', { class: 'it', onclick: () => fileSheet() }, '← Import and export'), at && fs[0] ? h('button', { class: 'btn', style: 'width:100%;margin-top:12px', onclick: () => { closeSheet(); addFolder(fs[0].uri, fs[0].name); } }, 'Look for new books') : null, box, st, out);
  if (!fs.length) { st.textContent = 'Connect Google Drive to see the files in this folder.'; return; }
  (async () => { st.textContent = 'Reading your folders…'; let bad = ''; for (const f of fs) { try { all.push(...await listDir(f)); } catch (e) { bad = `${f.name}: ${File.why(e)}`; } if (run !== fRunN) return; } st.textContent = bad; draw(); })();
}
/* a whole folder or a zip: every book in it, folders inside folders too */
// every readable file of a saved folder, each with its place in it; what was removed from the library by subfolder is left out
async function listDir(f, maxFiles = 3000) { const F = await getFsync().catch(() => null), d = { k: idFor(f.uri), name: f.name, uri: f.uri }, l = await (F ? F.listFolderRecursive(File, f.uri, { name: f.name, maxFiles }) : File.list(f.uri)); return l.map((x) => ({ ...x, dir: Dirs.place(x, d) })).filter((x) => x.dir); }
const claimDir = async (l, f) => { const n = await Dirs.claim(l, { k: idFor(f.uri), name: f.name, uri: f.uri }, { idFor, moved }); if (n) { syncSoon(); if (!R.id) library(true); } return n; };
const addFolder = async (uri, name, all) => { // all: chosen anew by hand, so a subfolder that was taken out comes back too; "Look for new books" leaves it out
  if (all || !folders().some((f) => f.uri === uri)) await Dirs.add(idFor(uri)); await setFolders([...folders().filter((f) => f.uri !== uri), { uri, name, auto: true }]); toast('Looking through the folder…');
  try { const f = { uri, name }, l = await listDir(f); await claimDir(l, f); library(true); if (!Dirs.removed(idFor(uri))) askMany(l, name); } catch (e) { sheet('Could not read this folder', h('p', {}, File.why(e))); }
};
window.__folder = (uri, name) => addFolder(uri, name, true);
async function pickFolder() {
  const l = await File.pick(true).catch((e) => { toast(File.why(e)); return []; }); if (!l.length) return; closeSheet(); if (!File.web) return addFolder(l[0].uri, l[0].name, true);
  const name = l[0].root || 'Folder', k = idFor('web:' + name); await Dirs.add(k); askMany(l.map((f) => ({ ...f, dir: Dirs.place(f, { k, name }) })), name);
}
const dirCtx = { h, sheet, closeSheet, toast, File, folders, keyOf: (u) => idFor(u), addFolder, atRisk, syncSoon: () => syncSoon(), leaveQueue: async (id) => { if (queue().includes(id)) await setQueue(queue().filter((x) => x !== id)); }, notesText: (id) => notesText(id), row: impRow, bake: (id) => bake(id), toNative, ask: ask2,
  movedTo: (id) => moved()[id], busy: () => importing || pendingLists.length > 0, reading: () => !!R.id, kind: () => sheetKind, setKind: (k) => { sheetKind = k; }, sheetOpen: () => !$('#sheet').hidden, awake: (on) => { if (on || (!importing && !scanning && !R.speak && !podInst?.isActive())) Native.awake(on); }, setClose: (f) => { onClose = f; }, done: () => { feed = []; library(true); look(true); },
  dropFolder: (k) => setFolders((S.marks.get('cfg-folders')?.folders || []).filter((f) => idFor(f.uri) !== k)) };
function askMany(l, name) {
  const mv = moved(), size = (x) => x.reduce((n, f) => n + (f.size || 0), 0);
  l = l.filter((f) => { const id = idFor(f.uri || ''); return !S.books.has(id) && !S.books.has(mv[id]); });
  if (!l.length) return sheet(name, h('p', {}, 'There are no new books in this folder. Nightstand looks for PDF, EPUB, text and zip files.'));
  if (l.length <= 100 && size(l) < 5e8) return importMany(l); // chosen by hand, so it starts at once; only a very big folder asks first
  sheet(name, h('p', {}, `${l.length} new ${l.length === 1 ? 'file' : 'files'}, ${mb(size(l))}. Nightstand keeps a copy of each, so they open without internet.`), h('button', { class: 'btn', style: 'width:100%', onclick: () => importMany(l) }, 'Import all'));
}
let importing = false, impNow = '', impShow = null, pendingLinks = [], pendingLists = [];
async function importMany(list, opts = {}) {
  if (importing) { if (!opts.quiet) { pendingLists.push(list); toast('These follow when the running import is finished'); } return { bad: [], same: [] }; }
  const quiet = !!opts.quiet;
  const q = list.map((f) => ({ f, d: 0 })), bad = [], badList = [], sameUris = [], addedIds = []; let i = 0, got = 0, zips = 0, left = 0, stop = false, hidden = false; const p = h('p', { role: 'status' }), bar = h('i');
  importing = true; Native.awake(true);
  const show = () => { hidden = false; $('#toast').hidden = true; sheet('Importing', p, h('div', { class: 'bar' }, bar), h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: () => closeSheet() }, 'Carry on in the background'), h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { stop = true; onClose = null; closeSheet(); } }, 'Stop')); sheetKind = 'import'; onClose = () => { hidden = true; syncBar(); }; };
  if (!quiet) { impShow = show; if (R.id) hidden = true; else show(); }
  try {
    for (; i < q.length && !stop && !S.tight; i++) {
      const { f, d } = q[i]; q[i] = null; // R2: release finished items & parent zips as we go
      if (!quiet) { impNow = `Importing ${i + 1} of ${q.length}`; if (hidden && !R.id) syncBar(); p.textContent = `${i + 1} of ${q.length}: ${f.name}`; bar.style.width = i / q.length * 100 + '%'; }
      if (Dirs.gone(f.dir)) { left++; continue; } // its folder was removed while it waited
      try {
        const r = await openFile(f, 'many');
        if (r?.more) { if (d > 2) throw { code: 'big' }; zips++; q.push(...r.more.map((x) => ({ f: x, d: d + 1 }))); }
        else if (r?.newId) { got++; addedIds.push(r.newId); }
        else if (f?.uri) sameUris.push(f.uri);
      } catch (e) {
        if (e?.code !== 'cancelled') { bad.push([f.name, File.why(e)]); if (f?.uri) badList.push({ uri: f.uri, code: e?.code }); }
      }
    }
  } finally {
    importing = false; if (!R.speak && !podInst?.isActive() && !scanning) Native.awake(false); if (!quiet) { impNow = ''; impShow = null; if (sheetKind === 'import') onClose = null; }
  }
  if (!R.id) library(true);
  pushAll();
  if (addedIds.length && !R.id) setTimeout(() => sortOnline({ gapMs: 0, max: Math.min(12, addedIds.length) }), 1500);
  const same = i - got - bad.length - zips - left;
  // Check if any newly imported books have messy file names (quietly offers a single review button)
  const messyBtn = h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', hidden: true }, 'Check messy book names');
  const ours = !R.id && (sheetKind === 'import' || (stop && $('#sheet').hidden)); // never over something else that was opened meanwhile
  if (!quiet && !ours) toast(`${got} ${got === 1 ? 'book' : 'books'} added` + (bad.length ? `, ${bad.length} could not be opened` : ''));
  else if (!quiet) {
    sheet(stop ? 'Stopped' : 'Import finished', h('p', {}, `${got} ${got === 1 ? 'book' : 'books'} added.` + (same > 0 ? ` ${same} already in your library.` : '') + (S.tight ? ' This device is full, so the rest was left out.' : '')), got && addedIds.some((id) => S.books.get(id)?.dir) ? h('p', { class: 'dim' }, 'To remove a folder later, hold its name on the front page.') : null, bad.length ? h('div', { class: 'lab' }, `${bad.length} could not be opened`) : null, ...bad.slice(0, 50).map(([n, w]) => h('div', { class: 'it' }, n, h('br'), h('small', {}, w))), messyBtn, h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: closeSheet }, 'Done'));
    if (addedIds.length) (async () => {
      const N = await getNamer();
      const cand = addedIds.filter((id) => { const b = S.books.get(id); return b && !b.nameKeep && !b.web && N.isMessy(b.drive?.title, b.title); });
      if (!cand.length) return;
      messyBtn.hidden = false;
      messyBtn.textContent = `Review ${cand.length} messy ${cand.length === 1 ? 'name' : 'names'}`;
      messyBtn.onclick = async () => {
        messyBtn.disabled = true; messyBtn.textContent = 'Checking names…';
        const found = [];
        for (const id of cand) { const sug = await suggestName(id); if (sug) found.push({ id, sug, sure: sug.sure }); }
        if (found.length) bulkRenameSheet(found); else toast('No better names found');
      };
    })();
  }
  if (pendingLists.length && !importing) { setTimeout(() => { const l = pendingLists.shift(); if (l) importMany(l); }, 1200); }
  while (pendingLinks.length && !importing) { const u = pendingLinks.shift(); await openLink(u); }
  return { bad: badList, same: sameUris };
}
window.__many = (l) => importMany(l.filter((f) => !f.gone));
/* an article or blog post, shared from the browser or pasted */
async function linkSheet(v = '') { const { linkIn } = await getArt(); const i = h('input', { type: 'url', placeholder: 'https://', value: v, 'aria-label': 'Link', autocapitalize: 'off', autocomplete: 'off', onkeydown: (e) => { if (e.key === 'Enter') go(); } }), go = () => { const u = linkIn(i.value); if (!u) return toast('That is not a link'); openLink(u); }; sheet('An article or blog', h('p', { class: 'dim' }, 'Paste its link. Or, while reading it in your browser, tap Share and choose Nightstand.'), i, h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: go }, 'Open'), window.Native?.siteSignOut ? h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { Native.siteSignOut(); toast('Signed out of all sites'); } }, 'Sign out of all sites') : null); i.focus(); }
let linkRun = 0;
async function openLink(u, loggedHtml, loggedUrl) {
  window.__learn?.close(); window.__news?.close();
  if (importing) { pendingLinks.push(u); return toast('Article queued until import finishes'); }
  const { article, articleFromHtml } = await getArt();
  const have = (x) => { const l = [...S.books].filter(([, b]) => b.web === x); return (l.find(([, b]) => !b.part) || l[0])?.[0]; }, reopen = async (id) => { await openBook(id); if (S.books.get(id)?.part) offerSignIn('Free part only.'); };
  const signIn = () => {
    const fn = window.Native?.siteLogin; if (!fn) return;
    import('./android.js').then(({ ask2 }) => ask2((id) => fn.call(Native, id, u))).then(async (r) => {
      if (!r) return;
      const html = r.file ? await fetch('/_site?k=' + encodeURIComponent(r.file)).then((x) => x.text()) : r.html;
      if (html) openLink(r.url || u, html, r.url || u);
    }, (e) => { if (e?.code !== 'cancelled') toast(File.why(e?.code ? e : { code: 'article' })); });
  };
  const offerSignIn = (msg) => {
    if (!window.Native?.siteLogin) return;
    const t = $('#toast');
    t.replaceChildren(h('span', {}, msg + ' '), h('button', { class: 'chip', style: 'margin-left:8px;min-height:36px;padding:0 12px;background:var(--bg);color:var(--ink)', onclick: () => { t.hidden = true; clearTimeout(tt); signIn(); } }, 'Sign in to this site'));
    t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 12000);
  };
  const run = ++linkRun; if (R.id) closeBook(); if (loggedHtml == null && have(u)) { closeSheet(); return reopen(have(u)); }
  sheet('Getting the article', h('p', { role: 'status' }, new URL(u).hostname.replace(/^www\./, '') + '…')); let shut = false; onClose = () => { shut = true; };
  try {
    const a = loggedHtml != null ? await articleFromHtml(loggedHtml, loggedUrl || u, { loggedIn: true }) : await article(u);
    if (shut || run !== linkRun) return; onClose = null; closeSheet();
    const old = a.web && have(a.web);
    if (old && loggedHtml == null) return reopen(old);
    await openFile({ ...await File.hold(a.blob, a.name), web: a.web, site: a.site });
    const now = R.id && S.books.get(R.id)?.web === a.web ? R.id : null; if (!now) return;
    if (a.partial) { S.books.get(now).part = 1; await S.save0('books', now, S.books.get(now), true); offerSignIn('Free part only.'); }
    else if (old && old !== now && !S.marksOf(old).length) { await S.removeBook(old); } // the full text takes the place of the free part, unless you wrote in that one
  }
  catch (e) { if (shut || run !== linkRun) return; if (!e?.code) console.warn(e); onClose = null; sheet('Could not open this page', h('p', {}, File.why(e?.code ? e : { code: 'article' })), h('button', { class: 'btn', onclick: () => openLink(u) }, 'Try again'), window.Native?.siteLogin ? h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { closeSheet(); signIn(); } }, 'Sign in to this site') : null); }
}
window.__link = async (t) => { const { linkIn } = await getArt(); const u = linkIn(t); u ? openLink(u) : sheet('No link in that', h('p', {}, 'Nightstand can open a web page when you share its link. In your browser, use Share while the article is open.')); };
/* what was read, and how much of it is left */
const span = (x) => { const n = x > 0 ? Math.max(1, Math.round(x)) : 0; return `${n.toLocaleString('en-IN')} ${n === 1 ? 'page' : 'pages'}`; };
let _stats, statsReq = 0;
function statsSheet() {
  const req = ++statsReq;
  (_stats ||= import('./stats.js')).then((M) => {
    if (req !== statsReq) return;
    M.renderStats({ S, Cloud, h, sheet, closeSheet, openBook, pctOf, span, day, kindOf, categoryOf, deviceRows, connectSheet, onClose: (f) => { onClose = f; }, connected: File.cloud.connected() });
    sheetKind = 'stats';
  }).catch((e) => { console.warn(e); toast('Could not load reading stats'); });
}
window.__signedIn = (bad) => { if (bad) return sheet('Google Drive', h('p', {}, File.why({ code: bad })), bad === 'play' ? h('button', { class: 'btn', onclick: closeSheet }, 'OK') : h('button', { class: 'btn', onclick: () => connectSheet() }, 'Try again')); toast('Google Drive connected'); library(true); syncNow(true).then(pushAll); if (!R.id) browseSheet(); };
/* syncing: the library file, notes waiting to be saved, and what changed in Drive meanwhile */
let sT2, looked = 0;
const syncSoon = () => { clearTimeout(sT2); sT2 = setTimeout(() => syncNow(), 6000); }; S.ontouch = syncSoon;
async function syncNow(all, quietBg) { clearTimeout(sT2); if (!File.cloud.connected() || navigator.onLine === false) return false; let gotNews = 0; const job = Cloud.sync(() => R.id, (n) => { gotNews = n; if (n) window.__learnRefresh?.(); if (n) window.__newsSynced?.(); if (!R.id) { if (n) library(true); else syncBar(); } else if (n) S.onchange('marks'); }); if (!R.id && !quietBg && !impNow) $('#sync').textContent = 'Syncing…'; const ok = await job; if (ok && (!quietBg || gotNews > 0)) look(all); return ok; }
async function look(now) { // changed and new files in Drive, at most every ten minutes
  if (!File.cloud.connected() || (!now && Date.now() - looked < 6e5)) return; looked = Date.now(); let changed = false;
  for (const [id, b] of [...S.books].filter(([, x]) => File.isDrive(x.drive?.uri)).sort((x, y) => (y[1].opened || 0) - (x[1].opened || 0)).slice(0, 15)) {
    if (R.id === id || saving.has(id)) continue; const have = !!await S.getFile(id); if (!have && (b.size || 0) > 6e7) continue; // very big ones only when opened
    try { const r = await refresh(id, b.drive.uri, have); if (r) changed = true; // no file yet: fetched now, so it opens without internet later
      if (b.missing) { delete b.missing; await S.save0('books', id, b, true); changed = true; } } catch (e) { if (e?.code === 'gone' && !b.missing) { b.missing = true; await S.save0('books', id, b, true); changed = true; } else if (e?.code === 'auth' || e?.code === 'offline') return; }
  }
  const l = []; for (const f of folders()) if (File.isDrive(f.uri)) try { l.push(...await listDir(f, 500)); } catch { /* next time */ } const seen = new Set(); const nextFeed = l.filter((f) => f.kind !== 'make' && !seen.has(f.uri) && seen.add(f.uri)).sort((x, y) => y.mod - x.mod);
  if (nextFeed.length !== feed.length || nextFeed.some((f, i) => f.uri !== feed[i]?.uri)) { feed = nextFeed; changed = true; }
  if (!R.id && changed) library(true);
  autoSync().catch(() => {});
}
async function autoSync() {
  if (!folders().length) return { found: 0, imported: 0 };
  const m = await getFsync().catch(() => null);
  if (!m) return { found: 0, imported: 0 };
  return m.watchedAutoSync({ File, S, folders, idFor, moved, importMany, place: (f, d) => folders().some((x) => x.uri === d.uri) ? Dirs.place(f, { k: idFor(d.uri), name: d.name, uri: d.uri }) : null, onList: claimDir, toast, isBusy: () => importing || !!R.id || !!scanning || !!pushJob || saving.size > 0 });
}
// brings a file in (or refreshes it): cleans out marks saved inside it and merges them with the ones held here
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), mem = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };
async function refresh(id, uri, quick) {
  if (quick) { const m = await File.info(uri), k = S.books.get(id); if (k && !m.gone && m.mod && m.mod === k.drive.mod) return null; }
  const m0 = await File.info(uri), r = await File.read(uri), b = S.books.get(id); if (b && File.isDrive(uri)) { if (!m0.write && !b.drive.off) b.drive.off = 'readonly'; else if (m0.write && b.drive.off === 'readonly') { delete b.drive.off; if (S.marksOf(id).length) b.chg = Date.now(); } } if (b && b.drive.sha === r.sha && await S.getFile(id)) { if (b.drive.mod !== m0.mod) { b.drive.mod = m0.mod; await S.save0('books', id, b, true); } return null; }
  const kd = await kind(r.blob); let s; try { s = kd === 'pdf' ? await (await getAnn()).strip(r.blob) : { blob: r.blob, marks: kd === 'epub' ? await notesIn(r.blob) : null }; } catch { s = { blob: r.blob, marks: null }; }
  if (R.id === id && R.x) return null; // being read right now: taken in at the next opening
  const good = b && await S.getFile(id), ends = async (z) => (await z.slice(Math.max(0, z.size - 2048)).text()).includes('%%EOF');
  if (good) try { (await openPdf(s.blob, true)).destroy?.(); if (kd === 'pdf' && !await ends(r.blob) && await ends(good)) throw { code: 'cut' }; } catch (e) { if (e?.code !== 'password') throw { code: 'read' }; } // a damaged or cut-off file never takes the place of the good copy
  await S.putFile(id, s.blob);
  if (s.marks) {
    const inside = new Map(s.marks.list.map(({ id: k, ...m }) => [k.replace('@', id), { ...m, book: id }])), since = b?.drive.saved || 0;
    if (b && !(File.isDrive(uri) && File.cloud.connected()) && (s.marks.at || 0) > since) for (const m of S.marksOf(id)) if (!inside.has(m.id) && (m.updated || 0) <= since) await S.purge('marks', m.id); // removed on another device
    for (const [k, m] of inside) { const o = S.marks.get(k); if ((S.gone.get('marks/' + k) || 0) >= (m.updated || 1)) continue; /* removed meanwhile */ if (!o || (o.updated || 0) < (m.updated || 0)) await S.save0('marks', k, m, true); }
  }
  if (b) { if (b.drive.sha && b.drive.sha !== r.sha) { delete b.drive.copy; delete b.drive.sent; } /* another app changed it: its Drive copy is out of date */ b.drive.sha = r.sha; b.drive.mod = m0.mod; b.drive.w = s.marks?.w || 1; if ((s.marks?.at || 0) < (b.drive.saved || 0) && S.marksOf(id).length) b.chg = Date.now(); b.size = s.blob.size; await S.save0('books', id, b, true); }
  return { ...r, ...s };
}
async function slides(pdf) { if (pdf.epub) return false; const v = (await pdf.getPage(Math.min(2, pdf.numPages))).getViewport({ scale: 1 }); return v.width > v.height * 1.05; }
// which shelf a new book goes on: by its title, its folder and its first pages; else the name of the folder it came from
const PLAIN = /^(downloads?|documents?|books?|e-?books?|pdfs?|files?|new folder.*|my files|nightstand|folder|misc|others?|storage|primary|sdcard|telegram.*|whatsapp.*|\d*)$/i;
const SORT_VER = 4;
async function sortBook(pdf, title, folder = '', art, opts = {}) {
  let text = '', author = '', subjects = [], twoCol = false;
  try {
    if (pdf.epub) {
      author = pdf.author || '';
      subjects = pdf.subjects || [];
      for (let n = 1; n <= Math.min(6, pdf.numPages) && text.length < 12000; n++) text += (await pdf.raw(n)).text + '\n';
    } else {
      const m = await pdf.getMetadata?.().catch(() => null);
      author = m?.info?.Author || '';
      if (m?.info?.Subject) subjects.push(m.info.Subject);
      if (m?.info?.Keywords) subjects.push(m.info.Keywords);
      for (let n = 1; n <= Math.min(6, pdf.numPages) && text.length < 12000; n++) {
        const pg = await pdf.getPage(n), tc = await pg.getTextContent();
        if (n === 1 && tc.items.length >= 20) {
          const w = pg.getViewport({ scale: 1 }).width || 600;
          let left = 0, right = 0, span = 0;
          for (const it of tc.items) { const x = it.transform?.[4] || 0, iw = it.width || 0; if (iw > w * 0.55) span++; else if (x + iw < w * 0.49) left++; else if (x > w * 0.51) right++; }
          if (left >= 8 && right >= 8 && span <= 4) twoCol = true;
        }
        text += tc.items.map((x) => x.str + (x.hasEOL ? '\n' : '')).join(' ') + '\n';
      }
    }
  } catch { /* the title has to do */ }
  try {
    const { classify } = await getSorter();
    const res = classify({ title, author, folder, subjects, text: text.slice(0, 12000), article: !!art, pages: pdf.numPages || 0, epub: !!pdf.epub, slides: !!opts.slides, twoCol, knownKind: opts.knownKind, knownShelf: opts.knownShelf, knownField: opts.knownField });
    if (!res.shelf && res.kind === 'book') { const n = folder.trim(); if (n && !PLAIN.test(n)) res.shelf = n.slice(0, 40); }
    return res;
  } catch (e) { console.warn(e); }
  const n = folder.trim();
  return { kind: art ? 'article' : 'book', shelf: n && !PLAIN.test(n) ? n.slice(0, 40) : undefined, field: undefined, topic: undefined };
}
let lastOnlineSort = 0;
async function sortOnline({ gapMs = 8000, max = 10 } = {}) {
  if (R.id || importing || document.hidden || !lookupSetting() || navigator.onLine === false) return 0;
  if (gapMs > 0 && Date.now() - lastOnlineSort < gapMs) return 0;
  const todo = [...S.books].filter(([, b]) => isBook(b) && b.shelfBy !== 'me' && (!b.shelf || !b.topic));
  if (!todo.length) return 0;
  let updated = 0, tried = 0;
  try {
    const { lookupOnline, isMissed, recordMiss } = await getSorter();
    for (const [id, b] of todo) {
      if (R.id || importing || document.hidden || !lookupSetting() || navigator.onLine === false) break;
      if (isMissed(id)) continue;
      if (tried > 0) await sleep(350);
      if (R.id || importing || document.hidden) break;
      const origMeta = b.metaAt || 0;
      try {
        lastOnlineSort = Date.now();
        tried++;
        const res = await lookupOnline(b, { id, author: b.author || '', lookupOn: lookupSetting });
        if (res.status === 'offline') break; // dropped connection is NOT a miss
        if (res.status === 'ok') {
          const n = S.books.get(id);
          if (n && n.shelfBy !== 'me' && (n.metaAt || 0) === origMeta) {
            let chg = false;
            if (!n.shelf && res.shelf) { n.shelf = res.shelf; chg = true; }
            if (!n.topic && res.topic) { n.topic = res.topic; chg = true; }
            if (chg) { n.metaAt = Date.now(); await S.save0('books', id, n, true); updated++; }
          }
          if (n && (!n.shelf || !n.topic)) recordMiss(id); // it is known there, but no better: do not ask again every time
        }
        if (res.status === 'ok' || res.status === 'miss') {
          if (tried >= max || updated >= max || max <= 1) break;
        }
      } catch { /* one failing book never blocks the ones after it */ }
    }
  } catch { /* ignore */ }
  if (updated) { if (!R.id) library(true); syncSoon(); }
  return updated;
}
async function sortOld() { // R6: re-sort once per rule version for auto-sorted books missing shelf/topic/field; never move hand-placed books or overwrite existing shelves on old books
  let movedAny = false;
  for (const [id, b] of [...S.books]) {
    if (R.id || importing) break;
    if (b.shelfBy === 'me' && (b.kindBy === 'me' || b.web || b.kind)) continue;
    const k0 = kindOf(b);
    const needs = (b.auto || 0) < SORT_VER && (!b.shelf || (!b.topic && k0 !== 'document') || (!b.kind && !b.web) || (k0 === 'paper' && !b.field));
    if (!needs) continue;
    const f = await S.getFile(id); if (!f) continue;
    const origMeta = b.metaAt || 0; let pdf = null;
    try {
      pdf = await openPdf(f, true);
      if (R.id || importing) break;
      const keepShelf = b.shelfBy === 'me' || !!b.shelf;
      const keepKind = b.kindBy === 'me' || !!b.kind; // what a thing is was never asked before, so it is decided once for older ones too
      const res = await sortBook(pdf, `${b.title} ${b.drive?.title || ''}`, '', b.web, {
        slides: b.mode === 'page',
        knownKind: keepKind ? k0 : undefined,
        knownShelf: keepShelf && b.shelf !== 'Research papers' && (keepKind || b.shelfBy === 'me') ? b.shelf : undefined,
        knownField: b.field || undefined
      });
      const n = S.books.get(id);
      if (n && (n.metaAt || 0) === origMeta) {
        let chg = false;
        if (!keepKind && !n.web && res.kind && res.kind !== n.kind) { n.kind = res.kind; chg = true; }
        if (!keepShelf && !n.shelf && res.shelf) { n.shelf = res.shelf; chg = true; }
        if (kindOf(n) === 'paper' && !n.field && res.field) { n.field = res.field; chg = true; }
        if (kindOf(n) !== 'document' && !n.topic && res.topic && (kindOf(n) !== 'book' || n.shelf === res.shelf)) { n.topic = res.topic; chg = true; }
        n.auto = SORT_VER;
        if (chg) { n.metaAt = Date.now(); movedAny = true; }
        await S.save0('books', id, n, true);
      }
    } catch {
      const n = S.books.get(id); if (n && (n.auto || 0) < SORT_VER) { n.auto = SORT_VER; await S.save0('books', id, n, true); }
    } finally { pdf?.destroy(); }
  }
  if (movedAny) { if (!R.id) library(true); syncSoon(); }
}
async function openFile(f, quiet) {
  if (f.kind === 'make') return makeSheet(f);
  if (f.load || (/\.zip$/i.test(f.name) && !File.isDrive(f.uri))) try {
    const z = f.load ? await f.load() : (await File.read(f.uri)).blob, more = /\.zip$/i.test(f.name) ? await booksIn(z) : null; if (more && !more.length) throw { code: 'empty' }; if (more) { for (const x of more) if (f.dir) x.dir = f.dir; return quiet ? { more } : importMany(more); } f = f.load || File.isLocal(f.uri) ? { ...await File.hold(z, f.name), folder: f.folder, dir: f.dir } : f;
  } catch (e) { if (quiet === 'many') throw e; return sheet('Could not open this file', h('p', {}, File.why(e)), h('button', { class: 'btn', onclick: () => fileSheet() }, 'Choose another')); }
  if (Dirs.gone(f.dir)) { if (quiet === 'many') return null; f.dir = undefined; } const id = idFor(f.uri); if (R.id && quiet !== 'many') closeBook(); const mv = moved()[id]; if (!S.books.has(id) && S.books.has(mv)) return quiet ? null : openBook(mv); if (S.books.has(id)) { const b = S.books.get(id), m = await File.info(f.uri).catch(() => ({})); if (m.write && b.drive.off === 'readonly') { delete b.drive.off; if (S.marksOf(id).length) b.chg = Date.now(); await S.save0('books', id, b, true); } return quiet ? null : openBook(id); }
  if (quiet !== 'many') toast('Opening ' + f.name);
  try {
    const m = await File.info(f.uri), r = await refresh(id, f.uri), twin = r.sha && [...S.books].find(([k, o]) => k !== id && o.drive?.sha === r.sha);
    if (twin && !(m.write && twin[1].drive.off)) { await S.dropFile(id); for (const x of S.marksOf(id)) await S.purge('marks', x.id); if (f.dir && !twin[1].dir) { Object.assign(twin[1], { dir: f.dir, dirAt: Dirs.stamp(twin[1]) }); await S.save0('books', twin[0], twin[1], true); } return quiet ? null : openBook(twin[0]); } // the same file, already here
    const pdf = await openPdf(r.blob, quiet === 'many'); if (pdf.plain && /\.(pdf|epub)$/i.test(f.name)) throw { code: 'notbook' }; /* a web page saved under a book's name */ await makeCover(id, pdf).catch(() => {}); const was = await Cloud.recall(id, r.sha).catch(() => null), old = was?.book || {}, isSlide = await slides(pdf);
    const sorted = old.shelf && old.kind ? { kind: old.kind, shelf: old.shelf, field: old.field, topic: old.topic } : await sortBook(pdf, `${pdf.title || ''} ${f.name}`, f.folder, f.web, { slides: isSlide, knownKind: old.kindBy === 'me' ? old.kind : undefined, knownShelf: old.shelf || undefined, knownField: old.field || undefined });
    const title = old.title || pdf.title || f.name.replace(/\.(pdf|epub|txt|md)$/i, '');
    await S.save0('books', id, { title, pages: pdf.numPages, size: r.blob.size, added: Date.now(), pct: old.pct ?? r.marks?.pct ?? 0, pos: old.pos || r.marks?.pos || { p: 1, o: 0 }, posAt: old.posAt, done: old.done, doneAt: old.doneAt, kind: old.kind || sorted.kind, shelf: old.shelf || sorted.shelf || undefined, field: old.field || sorted.field || undefined, topic: old.topic || sorted.topic || undefined, shelfBy: old.shelfBy, kindBy: old.kindBy, auto: SORT_VER, nameKeep: old.nameKeep, metaAt: old.metaAt || Date.now(), opened: old.opened, ...(f.dir ? { dir: f.dir, dirAt: Dirs.stamp(old) } : old.dir && !Dirs.gone(old.dir) ? { dir: old.dir, dirAt: old.dirAt } : old.dirAt ? { dirAt: old.dir ? Dirs.stamp(old) : old.dirAt } : {}), mode: isSlide ? 'page' : 'book', ...(f.web ? { web: f.web, site: f.site } : {}), drive: { uri: f.uri, title: f.name, place: m.place, sha: r.sha, mod: m.mod, saved: Date.now(), w: r.marks?.w || 1, ...(pdf.plain ? { off: 'text' } : m.write ? {} : { off: File.isLocal(f.uri) ? 'app' : 'readonly' }) } });
    let back = 0; for (const [k, x] of was?.marks || []) { const o = S.marks.get(k); if (!o || (o.updated || 0) < (x.updated || 0)) { await S.save0('marks', k, x, true); back++; } } if (back) { const b = S.books.get(id); b.chg = Date.now() + 1; await S.save0('books', id, b, true); }
    pdf.destroy(); if (twin) await adopt(twin[0], id); if (onPhone(S.books.get(id) || {}) && phoneSync() && File.cloud.connected() && navigator.onLine !== false && quiet !== 'many') copyToDrive(id, true); /* into Drive right away, while it is being read */
    if (Object.keys(Cloud.wish()).length) getDisc().then((D) => D.matchWishOnImport(S.books.get(id), Cloud)).then((hit) => { if (hit) { if (!R.id) library(true); syncSoon(); } }).catch(() => {});
    if (!quiet) {
      await openBook(id);
      const b = S.books.get(id);
      if (b && !b.nameKeep && isBook(b)) {
        getNamer().then((N) => { if (N.isMessy(f.name, b.title)) findRightName(id, false); }).catch(() => {});
      }
    }
    return { newId: id };
  } catch (e) { if (!e?.code) console.error(e); if (!S.books.has(id)) { S.forget(id); for (const x of S.marksOf(id)) S.purge('marks', x.id); } if (e?.code === 'cancelled') return; if (quiet === 'many') throw e; sheet('Could not open this file', h('p', {}, File.why(e)), h('button', { class: 'btn', onclick: () => fileSheet() }, 'Choose another')); }
}
// Word, Docs, slides and sheets: Drive turns them into a PDF first
async function makeSheet(f) {
  toast('Checking ' + f.name); let m = null; try { m = await File.cloud.made(f); } catch (e) { return sheet('Could not open this file', h('p', {}, File.why(e))); } if (m && !m.old) return openFile(m);
  const go = h('button', { class: 'btn', style: 'width:100%', onclick: async () => { go.disabled = true; go.textContent = 'Google is making the PDF…'; try { const n = await File.cloud.make(f); closeSheet(); openFile(n); } catch (e) { sheet('Could not make the PDF', h('p', {}, File.why(e))); } } }, m ? 'Make a new PDF' : 'Make a PDF and open it');
  sheet(f.name, h('p', {}, m ? 'This document has changed since its PDF was made. A new PDF starts without the notes in the earlier one.' : 'This kind of file cannot hold highlights. Google Drive will make a PDF of it, kept in a folder called Nightstand in your Drive. The original is not touched.'), go, m ? h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { closeSheet(); openFile(m); } }, 'Open the earlier PDF') : null);
}
// books imported from this device go into Drive by themselves whenever there is internet, notes and all, unless switched off in the Drive sheet
const phoneSync = (v) => { if (v !== undefined) mem('ns-phone', v); try { return localStorage.getItem('ns-phone') !== 'no'; } catch { return true; } };
const onPhone = (b) => !File.isDrive(b.drive?.uri) && (b.drive?.place === 'this phone' || b.drive?.place === 'this device');
async function pushPhone() {
  if (!phoneSync() || !File.cloud.connected() || navigator.onLine === false) return;
  let movedAny = false;
  for (const [id, b] of [...S.books]) {
    if (!onPhone(b) || R.id === id || saving.has(id)) continue;
    const err = await copyToDrive(id, true);
    if (err === 'auth' || err === 'full' || err === 'offline') break; // R4: stop loop on auth/full/offline
    if (!err) movedAny = true;
  }
  if (movedAny) syncSoon();
}
// a book that cannot be changed where it is gets a copy that can
const moving = new Set(), swap = new Set(), moved = () => { try { return JSON.parse(localStorage.getItem('ns-moved')) || {}; } catch { return {}; } };
async function copyToDrive(id, quiet) {
  const b = S.books.get(id); if (!b || moving.has(id)) return null; if (!quiet) { if (R.id) closeBook(); toast('Copying to your Drive…'); for (let i = 0; saving.has(id) && i < 300; i++) await sleep(100); } moving.add(id);
  try {
    const f = await S.file(id), k = await kind(f), ext = k === 'epub' ? '.epub' : k === 'text' ? '.txt' : '.pdf';
    // R4: nsCopy key from content hash (or web address for articles), not device id; still recognises old keys
    const contentTag = b.web ? 'w-' + idFor(b.web) : b.drive?.sha ? 's-' + b.drive.sha.slice(0, 32) : `${Cloud.device}-${id}`;
    const oldTag = b.drive.copy && b.drive.copy !== contentTag ? b.drive.copy : null;
    if (!b.drive.copy) { b.drive.copy = contentTag; await S.save0('books', id, b, true); }
    const makeCopy = async () => { const bkKind = kindOf(b), dir = bkKind === 'paper' ? await File.cloud.home('Research papers', b.field || '') : bkKind === 'document' ? await File.cloud.home('Documents', b.shelf || '') : await File.cloud.home(b.shelf); return File.cloud.create((b.drive.title || b.title).replace(/\.(pdf|epub|txt)$/i, '') + ext, new Blob([f], { type: k === 'epub' ? 'application/epub+zip' : k === 'text' ? 'text/plain' : 'application/pdf' }), dir, { appProperties: { nsCopy: b.drive.copy } }); };
    let n = await File.cloud.copied(contentTag) || (oldTag ? await File.cloud.copied(oldTag) : null);
    if (!n) try { n = await makeCopy(); } catch (e) { if (e?.code === 'gone') { File.cloud.clearFolders(); n = await makeCopy(); } else throw e; } // R4: recover if owner deleted cached folder
    const to = idFor(n.uri);
    if (!S.books.has(id) || (quiet && (R.id === id || saving.has(id)))) { if (S.books.has(id) && !b.drive.sent) { b.drive.sent = 1; await S.save0('books', id, b, true); toast('Added to your Google Drive'); } return null; } // opened or removed meanwhile: later, with the same copy
    swap.add(id);
    await S.putFile(to, f); const c = await S.getFile('cover:' + id); if (c) await S.putFile('cover:' + to, c);
    const fresh = !S.books.has(to); if (fresh) await S.save0('books', to, { title: b.title, pages: b.pages, size: b.size, added: Date.now(), web: b.web, site: b.site, kind: b.kind, shelf: b.shelf, field: b.field, topic: b.topic, shelfBy: b.shelfBy, kindBy: b.kindBy, auto: b.auto, nameKeep: b.nameKeep, ...(b.dirAt ? { dir: b.dir, dirAt: b.dirAt } : {}), drive: { uri: n.uri, title: n.name, place: 'Google Drive', sha: n.sha, mod: n.mod, saved: Date.now(), ...(['readonly', 'app'].includes(b.drive.off) || !b.drive.off ? {} : { off: b.drive.off }) } });
    if (!S.books.has(id)) { if (fresh) await S.removeBook(to); return null; } /* removed in this very moment; a book that was in Drive before stays */ mem('ns-moved', JSON.stringify({ ...moved(), [id]: to })); await adopt(id, to); swap.delete(id); if (!R.id) library(true);
    if (quiet) { if (unsaved(S.books.get(to))) await saveDrive(to); return null; }
    toast('Saved in the Nightstand folder in your Drive'); openBook(to); return null;
  } catch (e) { if (!quiet) sheet('Could not copy it', h('p', {}, File.why(e))); return e?.code || 'offline'; } finally { moving.delete(id); swap.delete(id); }
}
// moves marks, place, reading log, queue entry, ocr and backups from one book id to another
async function adopt(from, to) {
  const o = S.books.get(from), n = S.books.get(to); if (!o || !n) return;
  for (const { id: k, ...m } of S.marksOf(from)) await S.save0('marks', k.includes(from) ? k.replace(from, to) : `${k}~${to.slice(-5)}`, { ...m, book: to });
  Object.assign(n, { title: o.title, pos: o.pos, pct: o.pct, done: o.done, doneAt: o.doneAt, posAt: Date.now(), kind: o.kind, shelf: o.shelf, field: o.field, topic: o.topic, shelfBy: o.shelfBy, kindBy: o.kindBy, nameKeep: o.nameKeep, metaAt: Date.now(), opened: o.opened, mode: o.mode }); if ((o.dirAt || 0) > (n.dirAt || 0)) { if (o.dir && !Dirs.gone(o.dir)) n.dir = o.dir; else delete n.dir; n.dirAt = o.dirAt; } Cloud.moveRead(from, to); Pages.move(from, to); Cloud.moveRating(from, to);
  const ql = S.marks.get('cfg-queue')?.list; if (ql?.includes(from)) await setQueue(ql.map((x) => x === from ? to : x));
  await Col.moveBook(from, to);
  if (!S.books.has(from) || !S.books.has(to)) { if (!S.books.has(to)) for (const m of S.marksOf(to)) await S.purge('marks', m.id); return; } // removed while it was moving: it stays removed
  if (S.marksOf(to).length) n.chg = Date.now() + 1; await S.save0('books', to, n);
  for (const k of ['ocr:', 'baks:']) { const v = await S.getFile(k + from); if (v && !await S.getFile(k + to)) await S.putFile(k + to, k === 'baks:' ? v.map((x) => ({ ...x, list: x.list.map((m) => ({ ...m, id: m.id.replace(from, to) })) })) : v); }
  await S.removeBook(from);
}
function readOnlySheet(id) {
  const b = S.books.get(id), conn = File.cloud.connected(); sheet('This copy is read-only', h('p', {}, (File.isDrive(b.drive.uri) ? 'Its owner lets you read this file, not change it.' : 'Another app gave Nightstand this file for reading only.') + synced()), h('p', { class: 'dim' }, 'To keep your notes inside the file itself, save your own copy.'),
    conn ? h('button', { class: 'btn', style: 'width:100%', onclick: () => { closeSheet(); copyToDrive(id); } }, 'Save a copy in my Drive') : h('button', { class: 'btn', style: 'width:100%', onclick: () => connectSheet() }, 'Connect Google Drive'),
    File.web || File.isDrive(b.drive.uri) ? null : h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: async () => { const l = await File.pick(false).catch(() => []); if (l.length) { closeSheet(); openFile(l[0]); } } }, 'Choose it from its folder'), h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: closeSheet }, 'Keep reading'));
}
window.__view = (f) => { f.gone ? toast('That file could not be read. Share it again, or open it from inside Nightstand.') : openFile(f); };
const kept = (id, b, all, at) => ({ v: 1, w: 2, at, pos: b.pos, pct: b.pct, list: all.map(({ book, ...m }) => ({ ...m, id: m.id.replace(id, '@') })) });
async function inked(id, base, pdf, all, keep) { // the file with everything you marked inside it
  if (pdf.plain) throw { code: 'text' }; if (pdf.epub) return withNotes(base, keep); const x = extractor(pdf); await loadScans(id, x); return (await getAnn()).annotated(base, pdf, x, all.filter((m) => m.t === 'hl' || m.t === 'note' || (m.t === 'ink' && m.s?.length)), keep);
}
async function bake(id) { // for the export: { blob, bare }, bare when the notes could not go into the file
  const b = S.books.get(id); let base = await S.getFile(id); if (!base && b.drive?.uri && !File.isLocal(b.drive.uri)) { await refresh(id, b.drive.uri); base = await S.getFile(id); } if (!base) throw { code: 'read' };
  const all = S.marksOf(id); if (!all.length) return { blob: base }; let pdf = null;
  try { pdf = await openPdf(base, true); return { blob: await inked(id, base, pdf, all, kept(id, b, all, Date.now())) }; } catch (e) { console.warn(e); return { blob: base, bare: all.some((m) => m.t !== 'bm') }; } finally { pdf?.destroy?.(); }
}
async function saveDrive(id, loud, again) {
  const b = S.books.get(id); if (!b?.drive || (saving.has(id) && !again)) return; if (b.drive.off === 'text') return; if (b.drive.off === 'readonly') { if (loud) readOnlySheet(id); return; } saving.add(id); if (!R.id) library(true); const at = Date.now(); let pdf = null;
  try {
    const all = S.marksOf(id), base = await S.file(id); pdf = await openPdf(base);
    const keep = kept(id, b, all, at);
    await S.backup(id, snap(id)); const out = await inked(id, base, pdf, all, keep);
    const r = await File.write(b.drive.uri, out, b.drive.sha), n = S.books.get(id); if (n) { const { off, ...d } = n.drive; n.drive = { ...d, sha: r.sha, mod: r.mod, saved: at, w: 2 }; await S.save0('books', id, n, true); }
    if (!document.hidden && loud !== null) toast(File.isDrive(b.drive.uri) ? 'Saved in Google Drive' : (b.drive.place === 'this phone' || b.drive.place === 'this device') ? 'Saved in the file' : `Handed to the ${b.drive.place} app, which uploads it`);
  } catch (e) {
    pdf?.destroy(); pdf = null;
    if (e?.code === 'changed' && !again) { try { await refresh(id, b.drive.uri); } catch { /* the retry reports it */ } if (loud === null && S.books.get(id)?.drive.w > 1) { saving.delete(id); return; } /* another device did it meanwhile */ return saveDrive(id, loud, true); }
    console.warn(e); if (['readonly', 'signed', 'locked', 'text'].includes(e?.code)) { b.drive.off = e.code; S.save0('books', id, b, true); }
    loud === null ? null : loud ? sheet('Not saved in the file', h('p', {}, File.why(e)), h('p', { class: 'dim' }, 'Your notes are safe in the app.')) : toast(['signed', 'locked'].includes(e?.code) ? File.why(e) + ' Your notes are kept in the app.' : 'Saved on this device. It will go into the file when it can be reached.');
  }
  pdf?.destroy(); saving.delete(id); if (!R.id) library(true); const z = S.books.get(id);
  if (z && z.drive.saved === at && unsaved(z) && R.id !== id) return saveDrive(id); // marked again while it was saving
}
{ // any change to a highlight, note or drawing marks the book as needing a Drive save; bookRev tracks any book change in O(1)
  const touch = (m) => { const b = m && S.books.get(m.book); if (b?.drive) { if (b.drive.off === 'readonly' && !b.drive.told && m.t !== 'bm' && !(onPhone(b) && phoneSync() && File.cloud.connected())) { b.drive.told = 1; setTimeout(() => { if (R.id === m.book && $('#sheet').hidden) readOnlySheet(m.book); }, 700); } b.chg = Date.now(); sv('books', m.book, b, true); bookRev++; } }, sv = S.save0, rm = S.remove0, pg = S.purge.bind(S);
  S.save0 = (c, id, d, keep) => { if (c === 'books') bookRev++; return sv(c, id, d, keep); };
  S.remove0 = (c, id, at) => { if (c === 'books') bookRev++; return rm(c, id, at); };
  S.purge = (c, id) => { if (c === 'books') bookRev++; return pg(c, id); };
  S.save = (c, id, d, keep) => { const r = S.save0(c, id, d, keep); if (c === 'marks') touch(d); return r; };
  S.remove = (c, id) => { const m = c === 'marks' && S.marks.get(id), r = S.remove0(c, id); touch(m); return r; };
}
S.onchange = (c) => { if (!R.id) library(true); else if (c === 'marks') { paintMarks(); ribbon(); if (R.mode === 'page') drawInk(); } };

/* ---------- reader ---------- */
const R = { id: null };
const key = (p, o) => p * 1e6 + o, book = $('#book'), flow = $('#flow');
const wait = (m) => { $('#wait').hidden = !m; if (m) $('#wait').replaceChildren(m); };
const loadedFonts = new Set(); let turningUntil = 0, snapBookT = 0, bookSnapShown = null;
function saveBookSnap(now) {
  clearTimeout(snapBookT);
  if (!R.id || R.mode !== 'book' || !R.sec) return;
  const write = () => {
    if (!R.id || R.mode !== 'book' || !R.sec) return; if (!now && (Tmod?.isTurning() || drag)) { snapBookT = setTimeout(write, 250); return; }
    try {
      const blocks = []; let chars = 0;
      for (const b of R.sec.blocks) {
        if (b.fig || b.src || !b.runs) continue;
        const t = b.runs.map((r) => r.t).join('');
        chars += t.length; if (chars > 28000) break;
        blocks.push([b.type, b.runs.map((r) => [r.p, r.o, r.t])]);
      }
      const data = JSON.stringify({ v: 1, id: R.id, title: S.books.get(R.id)?.title || '', pos: R.pos, page: R.page, N: R.N, k: R.k, a: R.sec.a, b: R.sec.b, fl: $('#fl').textContent, fr: $('#fr').textContent, blocks });
      localStorage.setItem('ns-bsnap:' + R.id, data);
      let idx = []; try { idx = JSON.parse(localStorage.getItem('ns-bsnap-idx') || '[]'); } catch {}
      idx = [R.id, ...idx.filter((x) => x !== R.id)];
      while (idx.length > 5) { const old = idx.pop(); try { localStorage.removeItem('ns-bsnap:' + old); } catch {} }
      localStorage.setItem('ns-bsnap-idx', JSON.stringify(idx));
    } catch { /* ignore */ }
  };
  now ? write() : snapBookT = setTimeout(write, 200);
}
function paintBookSnap(id, wantPos) {
  let d; try { d = JSON.parse(localStorage.getItem('ns-bsnap:' + id) || 'null'); } catch { return false; }
  if (!d || d.v !== 1 || d.id !== id || !d.blocks?.length) return false;
  if (wantPos && (wantPos.p !== d.pos?.p || Math.abs((wantPos.o || 0) - (d.pos?.o || 0)) > 50)) return false;
  $('#rd').hidden = false; $('#lib').hidden = true; tint(); $('#rd').classList.add('clean');
  getTurn().catch(() => {}); wait('');
  book.hidden = false; $('#orig').hidden = true;
  let first = true;
  flow.replaceChildren(...d.blocks.map(([type, runs]) => {
    const tag = type === 'li' ? 'div' : type === 'sm' ? 'p' : type, e = h(tag, { class: type === 'li' ? 'li' : type === 'sm' ? 'sm' : first ? 'first' : '' }); first = false;
    for (const [, , t] of runs) e.append(h('span', {}, t));
    return e;
  }));
  measure(); book.scrollLeft = Math.min(d.page || 0, Math.max(0, R.pages - 1)) * (R.W || 0);
  $('#fl').textContent = d.fl || `Page ${d.pos?.p || 1} of ${d.N || 1}`; $('#fr').textContent = d.fr || '0%';
  bookSnapShown = id;
  return true;
}

async function openBook(id, at, silentSnap, fromEl) {
  window.__learn?.close(); window.__news?.close();
  if (R.id) return; if (swap.has(id)) { for (let i = 0; swap.has(id) && i < 300; i++) await sleep(50); return openBook(S.books.has(id) ? id : moved()[id], at); } // on its way into Drive this very moment
  const b = S.books.get(id); if (!b) { if (bookSnapShown === id) { bookSnapShown = null; $('#rd').hidden = true; $('#lib').hidden = false; tint(); } return; }
  const recapSnap = { ...b };
  const maybeRecap = !at && !b.done && (b.pct || 0) >= 0.05 && b.opened && (Date.now() - b.opened) >= 5 * 864e5;
  if (fromEl) openBookAnim({ fromEl, paperBg: PAPERS[P.paper][1], pct: b.pct || 0, stillScreen, onReveal: tint });
  if (!bookSnapShown && !at && (b.mode || 'book') === 'book' && !saving.has(id)) paintBookSnap(id, b.pos);
  const keepSnap = (silentSnap || bookSnapShown === id) && bookSnapShown === id && !at && (b.mode || 'book') === 'book';
  Object.assign(R, { id, mode: b.mode || 'book', pos: { ...(b.pos || { p: 1, o: 0 }) }, k: -1, page: 0, pages: 1, undo: [], hist: [], from: null, shown: 0, tool: null, toc: [], z: 1, kept: [], on: null, look: null, readySec: new Map() });
  $('#rd').hidden = false; $('#lib').hidden = true; tint(); $('#rd').classList.add('clean');
  getTurn().catch(() => {});
  if (!keepSnap) { wait(saving.has(id) ? 'Finishing the last save…' : 'Opening…'); flow.replaceChildren(); $('#fl').textContent = $('#fr').textContent = ''; }
  bookSnapShown = null;
  try { localStorage.setItem('ns-last', id); } catch { /* fine */ }
  if (location.hash !== '#reading') location.hash = 'reading';
  chrome(); showBack(); pinned();
  try {
    // With a copy on the device the book opens at once and can be used; the internet is asked meanwhile, never waited for
    const kept = await S.getFile(id), at0 = b.posAt || 0, news = File.cloud.connected() && navigator.onLine !== false && Date.now() - Cloud.state.at > 6e4 ? Cloud.sync(() => null).catch(() => {}) : null; if (R.id !== id) return;
    if (!kept) { for (let i = 0; saving.has(id) && i < 300; i++) await sleep(100); if (news) await Promise.race([news, sleep(2500)]); if (R.id !== id) return; }
    const u = b.drive?.uri; if (u && !kept) await refresh(id, u).catch((e) => { throw new Error(File.why(e)); }); if (R.id !== id) return;
    R.still = !!news && !at; if (b.pos) R.pos = { ...b.pos }; R.stay = !at && (b.pos || news) ? key(R.pos.p, R.pos.o || 0) : null; if (at) R.pos = { p: at.p, o: at.o || 0 }; const f = kept || await S.file(id), pdf = await openPdf(f); if (R.id !== id) return pdf.destroy();
    R.pdf = pdf; R.x = extractor(pdf); await loadScans(id, R.x); if (R.id !== id) return pdf.destroy(); if (pdf.epub) R.mode = 'book'; $('#mode').hidden = !!pdf.epub; R.N = pdf.numPages; R.pos.p = Math.min(R.pos.p, R.N); $('#scrub').max = R.N;
    if (!await S.getFile('cover:' + id)) makeCover(id, pdf).catch(() => {});
    if (pdf.plain && b.drive) b.drive.off = 'text'; b.opened = Date.now(); b.pages = R.N; S.save('books', id, b); outline(id);
    await setMode(R.mode); if (at && R.id === id) lookedUp(); mem('ns-open', '1');
    if (kept && u) lookLater(id, u); if (news) follow(id, news, at0, !!at);
    if (maybeRecap && R.id === id) {
      import('./recap.js').then((m) => {
        if (R.id !== id || !m.shouldOfferRecap(recapSnap, id)) return;
        const t = $('#toast');
        t.replaceChildren(
          h('span', {}, 'Welcome back · '),
          h('button', { class: 'chip', style: 'margin-left:6px;min-height:40px;padding:0 12px;background:var(--bg);color:var(--ink)', onclick: () => { t.hidden = true; clearTimeout(tt); m.dismissRecap(id); m.openRecap(aiCtx()); } }, 'Where was I?'),
          h('button', { class: 'chip', style: 'margin-left:6px;min-height:40px;padding:0 10px;background:transparent;color:var(--bg)', 'aria-label': 'Dismiss recap', onclick: () => { t.hidden = true; clearTimeout(tt); m.dismissRecap(id); } }, '×'));
        t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 10000);
      }).catch(() => {});
    }
    let seen; try { seen = localStorage.getItem('ns-tip'); localStorage.setItem('ns-tip', 1); } catch { seen = 1; }
    if (!seen) toast('Swipe to turn the page, tap for the menu');
  } catch (e) { if (R.id === id) { stopBookAnim(); wait(h('div', {}, h('p', {}, e?.name ? (e.name === 'Error' ? e.message : 'This PDF could not be opened.') : 'This PDF could not be opened.'), h('button', { class: 'btn', onclick: closeBook }, 'Back to library'))); console.error(e); } }
}
// a newer file in Drive is noticed while the book is open, and taken in as soon as it is closed
const newer = new Set();
function lookLater(id, uri) { File.info(uri).then((m) => { const b = S.books.get(id); if (b && !m.gone && m.mod && m.mod !== b.drive.mod && !saving.has(id)) newer.add(id); }).catch(() => { if (R.id === id && navigator.onLine !== false) toast('Showing the last copy. The original could not be reached.'); }); }
// the place reached on another device: gone to if nothing was touched here yet, else a button leads there
function follow(id, news, at0, sent) {
  news.then(async () => {
    const b = S.books.get(id), still = R.still; R.still = false; if (R.id !== id || !b?.pos || sent || (b.posAt || 0) <= at0) return; const to = { ...b.pos }; if (key(to.p, to.o || 0) === key(R.pos.p, R.pos.o || 0)) return;
    if (still) { await go(to.p, to.o || 0); toast('Here is where you stopped on your other device'); } else { (R.hist ||= []).push(to); later.n = 0; showBack(); }
  }).catch(() => { R.still = false; });
}
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { R.still = false; }, true);
function closeBook(next = false) { // next: another book follows at once
  if (!R.id) return; Lock.set(false); stopBookAnim(); Tmod?.finishNow(); clearTimeout(readyT); dropReady(); stopListen(); podInst?.stop(); mem('ns-open', ''); const was = R.id; if (!R.still) savePos(true); R.still = false; clearTimeout(pT); clearSel(); closeSheet(); setTool(null); R.pdf?.destroy(); urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  dropKept(); R.on = null; R.readySec?.clear(); cv.width = cv.height = 0;
  hideDef(); R.id = R.pdf = R.x = R.sec = null; Pages.shown(); splMod?.closeSplit(); plainSync(); $('#rd').hidden = true; $('#lib').hidden = false; tint(); wait(''); flow.replaceChildren(); library(true);
  const toEl = document.querySelector(`#grid .bk[data-bid="${CSS.escape(was)}"] .cv`) || $('#now .cv');
  if (toEl) closeBookAnim({ toEl, paperBg: PAPERS[P.paper][1], stillScreen });
  if (location.hash === '#reading' && next !== true && Date.now() - goingBack >= 2000) { goingBack = Date.now(); /* one step back at a time */ history.back(); }
  if (S.books.get(was) && unsaved(S.books.get(was)) && !S.books.get(was).drive.off) saveDrive(was); else if (S.books.get(was)?.drive?.off && S.marksOf(was).length) S.backup(was, snap(was)); syncSoon(); if (phoneSync()) setTimeout(pushAll, 1500);
  if (newer.delete(was)) setTimeout(() => { const b = S.books.get(was); if (b && R.id !== was && !saving.has(was)) refresh(was, b.drive.uri, true).catch(() => { /* next time */ }); }, 400);
}
let goingBack = 0; // the step back that closing a book makes arrives a moment later: it must not close the book that was opened meanwhile
addEventListener('hashchange', () => { if (location.hash === '#reading') return; const own = Date.now() - goingBack < 2000; goingBack = 0; if (!R.id) return; if (own) location.hash = 'reading'; else closeBook(); });
async function outline(id) {
  if (R.x.epub) { R.toc = R.x.toc; return status(); }
  const o = await R.pdf.getOutline().catch(() => null); if (!o) return; const out = [], pdf = R.pdf;
  const walk = async (items, d) => { for (const it of items) { if (out.length > 400) return; try { let t = it.dest; if (typeof t === 'string') t = await pdf.getDestination(t); if (t) out.push({ t: it.title, d, p: (typeof t[0] === 'number' ? t[0] : await pdf.getPageIndex(t[0])) + 1 }); } catch { /* broken entry */ } if (d < 2 && it.items?.length) await walk(it.items, d + 1); } };
  await walk(o, 0); if (R.id === id) { R.toc = out; status(); }
}

async function setMode(m) {
  Tmod?.finishNow();
  if (R.x.epub) m = 'book'; if (m === 'page') stopListen();
  R.mode = m; clearSel(); setTool(null); book.hidden = m !== 'book'; $('#orig').hidden = m !== 'page';
  document.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('on', x.dataset.m === m)); chrome();
  const b = S.books.get(R.id); if (b && b.mode !== m) b.mode = m;
  await go(R.pos.p, R.pos.o);
}
$('#mode').onclick = (e) => { const m = e.target.dataset.m; if (m && m !== R.mode) setMode(m); };
async function go(p, o = 0) {
  R.pos = { p: Math.max(1, Math.min(R.N, p)), o }; const b = S.books.get(R.id); if (b?.pos?.p === R.pos.p && (b.pos.o || 0) === o) R.stay = key(R.pos.p, o); // at the place of the other device: going on from there is a move, however quick
  if (R.mode === 'page') return showPage();
  const k = R.x.secOf(R.pos.p); if (k !== R.k) await loadSec(k); if (R.k !== k) return;
  place();
}

/* book view: CSS columns, one screen per page */
const urls = []; let secRun = 0;
function buildFnMap(blocks) {
  const m = new Map();
  for (const b of blocks) {
    if (b.fig || !b.runs) continue;
    const txt = b.runs.map((r) => r.t).join(' ').trim();
    const hit = txt.match(/^\[(\d{1,3})\]\s+(.{8,})/) || (b.type === 'sm' && txt.match(/^(\d{1,3})[.)\s]+(.{8,})/));
    if (hit && !m.has(hit[1])) m.set(hit[1], hit[2].slice(0, 600));
  }
  return m;
}
// A table, a formula or a slide is shown as a picture of the page. Its own words lie over it, see-through and in their places, so they can be chosen, marked, looked up and found like all others
let pen = null;
function overText(b, w, spans) {
  const box = h('div', { class: 'tl' }); if (!pen) { pen = document.createElement('canvas').getContext('2d'); pen.font = '100px sans-serif'; }
  for (const r of b.rows) for (const s of r.segs || [r]) {
    const from = s.at || 0, at = Math.max(0, from), t = r.t.slice(at, from + s.t.length); if (!t.trim()) continue;
    const size = s.size || r.size, sp = h('span', { style: `margin-left:${((s.x0 - b.x0) / w * 100).toFixed(3)}%;margin-top:${((s.y - size * .95 - b.y0) / w * 100).toFixed(3)}%;font-size:${(size / w * 100).toFixed(3)}cqw;letter-spacing:${((s.x1 - s.x0) / size / t.length - pen.measureText(t).width / 100 / t.length).toFixed(4)}em` }, t + ' ');
    sp._t = t + ' '; sp._pos = [b.p, r.o + at, t.length + 1]; sp._over = true; spans.push(sp); box.append(sp);
  }
  return box;
}
function buildSecDom(s) {
  const frag = document.createDocumentFragment(), spans = [], figs = [], fnMap = buildFnMap(s.blocks);
  let first = true;
  for (const b of s.blocks) {
    if (b.src) { const f = h('figure', {}, h('img', { alt: b.alt || '', src: b.src, onload: () => { clearTimeout(rT); rT = setTimeout(relayout, 120); } })); f._pos = [b.p, b.o, 0]; f._b = b; spans.push(f); frag.append(f); continue; }
    if (b.fig) {
      const w = b.x1 - b.x0, ht = b.y1 - b.y0, im = h('img', { alt: 'Figure from page ' + b.p, width: Math.round(w * 2), height: Math.round(ht * 2) }), pic = h('div', { class: 'pic', style: `width:min(100%, calc((var(--ph) - 60px) * ${w / ht}));aspect-ratio:${w}/${ht}` }, im);
      const f = h('figure', {}, pic); f._im = im; f._pos = [b.p, b.o, 0]; f._b = b; spans.push(f); figs.push(f); if (b.rows?.length) pic.append(overText(b, w, spans)); frag.append(f); continue;
    }
    const tag = b.type === 'li' ? 'div' : b.type === 'sm' ? 'p' : b.type, e = h(tag, { class: b.type === 'li' ? 'li' : b.type === 'sm' ? 'sm' : first ? 'first' : '' }); first = false;
    for (const r of b.runs) {
      const sp = h('span', {}, r.t); sp._t = r.t; sp._pos = [r.p, r.o, r.t.length];
      if (r.links?.length) sp._links = r.links;
      spans.push(sp); e.append(sp);
    }
    frag.append(e);
  }
  if (!s.blocks.length) frag.append(h('p', { class: 'first dim' }, 'These pages are blank.'));
  return { sec: s, frag, spans, figs, fnMap };
}
function prepSec(k, run, id) {
  if (!R.x || k < 0 || k >= R.x.count || R.readySec?.has(k)) return;
  const goPrep = async () => {
    if (run !== secRun || R.id !== id || !R.x || R.readySec?.has(k)) return;
    try {
      const s = await R.x.section(k);
      if (run !== secRun || R.id !== id || !R.readySec) return;
      R.readySec.set(k, buildSecDom(s));
      for (const j of R.readySec.keys()) if (Math.abs(j - R.k) > 1) R.readySec.delete(j);
    } catch { /* next time */ }
  };
  typeof requestIdleCallback === 'function' ? requestIdleCallback(goPrep, { timeout: 300 }) : setTimeout(goPrep, 20);
}
async function loadSec(k, at) {
  const run = ++secRun, id = R.id, opening = R.k < 0;
  let built = R.readySec?.get(k);
  if (built) R.readySec.delete(k);
  else {
    const slow = setTimeout(() => wait('Laying out pages…'), 120);
    let s; try { s = await R.x.section(k); } finally { clearTimeout(slow); }
    if (run !== secRun || R.id !== id) return;
    built = buildSecDom(s);
  }
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  R.k = k; R.sec = built.sec; R.spans = built.spans; R.figs = built.figs; R.fnMap = built.fnMap;
  flow.replaceChildren(built.frag);
  paintMarks();
  const fSpec = `${P.size}px ${FONTS[P.font]}`;
  if (!loadedFonts.has(fSpec)) { await document.fonts.load(fSpec).catch(() => {}); loadedFonts.add(fSpec); }
  measure(); wait('');
  if (at === 'end') turnTo(R.pages - 1, false); else if (at === 'start') turnTo(0, false);
  saveBookSnap(true);
  figures(run);
  // Prepare next section (and previous on >4 GB devices) off-screen in idle slices so section-edge turns only swap
  // a moment later, so it never competes with the page being opened
  setTimeout(() => { prepSec(k + 1, run, id); if (!SMALL && k > 0) prepSec(k - 1, run, id); }, opening ? 350 : 0);
}
function measure() {
  const br = book.getBoundingClientRect(), W = br.width, H = br.height; if (!W) return;
  dropReady();
  const two = W > 900 && W > H, m = P.m + (two ? 24 : Math.max(0, (W - 720) / 2));
  const cw = Math.max(120, Math.floor(two ? (W - 4 * m) / 2 : W - 2 * m) - 4);
  flow.style.setProperty('--m', m + 'px'); flow.style.setProperty('--cw', cw + 'px'); root.style.setProperty('--ph', H + 'px');
  $('#end').style.left = 0; book.scrollLeft = 0; const last = flow.lastElementChild; let r = 0; if (last) for (const c of last.getClientRects()) r = Math.max(r, c.right);
  R.W = W; R.pages = Math.max(1, Math.ceil((r - br.left - 2) / W)); $('#end').style.left = Math.round(R.pages * W) - 1 + 'px';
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
  R.page = Math.max(0, Math.min(R.pages - 1, n)); turningUntil = Date.now() + 450; snapping = Date.now() + (smooth ? 420 : 60);
  book.scrollTo({ left: R.page * R.W, behavior: smooth && !stillScreen() ? 'smooth' : 'instant' });
  // first text on this screen is the reading position
  const L = book.getBoundingClientRect().left - book.scrollLeft + R.page * R.W; let a = 0, b = R.spans.length - 1;
  while (a < b) { const m = (a + b) >> 1, rs = R.spans[m].getClientRects(); (rs.length ? rs[rs.length - 1].right : 0) > L + 1 ? b = m : a = m + 1; }
  const s = R.spans[a]; if (s) { const c = s.getClientRects(); let o = s._pos[1]; if (s._t && c.length > 1 && c[0].left < L) { let w0 = 0, w = 0; for (const q of c) { w += q.width; if (q.left < L) w0 += q.width; } o += Math.ceil(s._pos[2] * w0 / w); } R.pos = { p: s._pos[0], o }; }
  status(); savePos(); saveBookSnap(); readySoon(); plainSoon();
  if (R.x && R.k + 1 < R.x.count && R.page >= R.pages - 2) setTimeout(() => { if (R.x && R.k + 1 < R.x.count) R.x.section(R.k + 1).catch(() => {}); }, 80);
}
let sT; book.addEventListener('scroll', () => { if (R.id && R.W && (drag?.word || (!drag?.on && hasSel())) && Math.abs(book.scrollLeft - R.page * R.W) > 1) { book.scrollLeft = R.page * R.W; return; } if (Date.now() < snapping || drag) return; clearTimeout(sT); sT = setTimeout(() => { if (!drag && R.id && R.W) book.scrollLeft = R.page * R.W; }, 120); });
function celebrateFinish() {
  if (stillScreen()) return;
  const el = document.createElement('div');
  el.className = 'celeb';
  const cols = ['#2b5876', '#d9a800', '#4c9a30', '#d1382c', '#8fb8d4'];
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.3;
    const r = 60 + Math.random() * 90;
    const p = document.createElement('i');
    p.style.cssText = `background:${cols[i % cols.length]};--dx:${Math.round(Math.cos(a) * r)}px;--dy:${Math.round(Math.sin(a) * r - 30)}px;--rot:${Math.round((Math.random() - 0.5) * 360)}deg;`;
    el.appendChild(p);
  }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function finishBook() {
  const b = S.books.get(R.id); if (!b) return;
  const firstFinish = !b.done;
  if (firstFinish) leaveQueue(R.id);
  if (firstFinish) Cloud.noteRead(R.id, (e) => { e.d = Date.now(); e.t = b.title; e.k = b.web ? 'a' : 'b'; e.kind = kindOf(b); }); // R5: log the finish
  if (firstFinish) b.doneAt = Date.now(); b.done = true; b.pct = 1; b.posAt = Date.now(); S.save('books', R.id, b); toast('You have reached the end');
  if (firstFinish) celebrateFinish();
}
async function turn(d) {
  if (R.hist?.length && ++later.n > 4) { R.hist = []; showBack(); }
  if (!R.x || !$('#wait').hidden) return; $('#rd').classList.add('clean');
  const tm = Tmod || await getTurn();
  tm.finishNow();
  const st = tm.effectiveStyle(P.turn), view = $('#view'), still = st === 'none';
  const play = (o) => { turningUntil = Date.now() + 620; tm.startTurn({ view, style: st, dir: d, ...o })?.commit(); };
  if (R.mode === 'page') {
    const p = R.pos.p + d;
    if (p < 1) return;
    if (p > R.N) return finishBook();
    const old = still ? null : tm.snapOrig(orig, stage, cv);
    R.pos = { p, o: 0 };
    await showPage();
    hapticTick();
    if (old && R.pos.p === p) play(d > 0 ? { front: old } : { front: tm.snapOrig(orig, stage, cv), under: old, back: true }); else if (old) tm.freeSnap(old);
    return;
  }
  const n = R.page + d, inside = n >= 0 && n < R.pages, k = R.k + d;
  if (!inside) { if (k < 0) return; if (k >= R.x.count) return finishBook(); }
  const o = still ? null : sheets(d, st);
  if (inside) turnTo(n, false);
  else await loadSec(k, d > 0 ? 'start' : 'end').catch(() => { wait(''); toast('Those pages could not be read. Try Original page.'); });
  hapticTick();
  if (!o) return;
  if (!inside && R.k !== k) { tm.freeSnap(o.front); tm.freeSnap(o.under); return; }
  if (o.back) o.front = pageCopy(R.page, null); else if (o.two) o.rear = pageCopy(R.page, d > 0 ? 'left' : 'right');
  play(o);
}
const twoUp = () => { const br = book.getBoundingClientRect(); return br.width > 900 && br.width > br.height; };
// Copies of the page on screen, made while it is being read, so that a turn starts at once
let ready = null, readyT = 0; const sigOf = (two) => [R.id, R.k, R.page, R.W, book.clientHeight, two, P.paper, P.font, P.size, P.lh, P.m, P.just, plainOn()].join(':');
const pageCopy = (page, half) => { const w = Tmod.snapBook(book, flow, page, R.W, half), p = plains.size ? plains.get(plainKey(page)) : null; if (p) { const c = drawPlain(document.createElement('div'), p); c.style.width = R.W + 'px'; c.style.left = half === 'right' ? -R.W / 2 + 'px' : 0; c.style.right = 'auto'; w.append(c); } return w; };
const dropReady = () => { if (ready) { ready.el.forEach((e) => Tmod.freeSnap(e)); ready = null; } };
function sheets(d, st) {
  const two = st === 'paper' && twoUp(), sig = sigOf(two);
  let el; if (ready?.sig === sig) { el = ready.el; ready = null; } else { dropReady(); el = two ? ['left', 'right'].map((x) => pageCopy(R.page, x)) : [pageCopy(R.page, null)]; }
  if (two) return d > 0 ? { two, front: el[1], under: el[0] } : { two, front: el[0], under: el[1] };
  return d > 0 ? { front: el[0] } : { under: el[0], back: true };
}
function readySoon() {
  clearTimeout(readyT);
  readyT = setTimeout(async () => {
    const tm = Tmod || await getTurn(), st = tm.effectiveStyle(P.turn);
    if (!R.id || R.mode !== 'book' || !R.W || st === 'none' || document.hidden) return; if (drag || tm.isTurning() || hasSel()) return readySoon();
    dropReady(); const two = st === 'paper' && twoUp();
    ready = { sig: sigOf(two), el: two ? ['left', 'right'].map((x) => pageCopy(R.page, x)) : [pageCopy(R.page, null)] };
    $('#view').append(...ready.el);
  }, 420);
}
new MutationObserver(() => { dropReady(); if (R.id && R.mode === 'book') readySoon(); }).observe(flow, { subtree: true, childList: true, characterData: true, attributes: true });
function relayout() { if (!R.id || !R.x || R.mode !== 'book' || !R.sec) return; const k = { ...R.pos }; measure(); R.pos = k; place(); }
let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (!R.id || !R.x) return; if (/TEXTAREA|INPUT/.test(document.activeElement?.tagName)) return; if (splMod?.isSplitOpen() && !splMod.canSplit()) splMod.closeSplit(); chrome(); R.mode === 'book' ? relayout() : showPage(); }, 160); });
async function figures(run) {
  for (const f of [...R.figs]) {
    const b = f._b; try {
      const pg = await R.pdf.getPage(b.p); if (run !== secRun) return;
      const sc = Math.min(4, Math.max(1.5, R.W * Math.min(2.5, devicePixelRatio || 1) / (b.x1 - b.x0))), c = document.createElement('canvas'); c.width = (b.x1 - b.x0) * sc; c.height = (b.y1 - b.y0) * sc;
      await pg.render({ canvasContext: c.getContext('2d'), viewport: pg.getViewport({ scale: sc, offsetX: -b.x0 * sc, offsetY: -b.y0 * sc }) }).promise;
      const bl = await new Promise((r) => c.toBlob(r, 'image/png')); c.width = c.height = 0; if (run !== secRun) return; const u = URL.createObjectURL(bl); urls.push(u); f._im.src = u; if (plainOn()) { $('#plain')._k = ''; plainSync(); }
    } catch { if (run !== secRun) return; }
  }
}

/* footer, slider, saving the place */
function chapter() { const i = R.toc.findLastIndex((t) => t.p <= R.pos.p); return i < 0 ? null : { t: R.toc[i].t, end: R.toc.find((t) => t.p > R.pos.p)?.p || R.N + 1 }; }
function frac() { if (R.mode === 'page') return R.N < 2 ? 1 : (R.pos.p - 1) / (R.N - 1); const span = R.sec ? R.sec.b - R.sec.a + 1 : 1; return R.sec ? Math.min(1, (R.sec.a - 1 + (R.page + (R.k === R.x.count - 1 && R.page === R.pages - 1 ? 1 : 0)) / R.pages * span) / R.N) : 0; }
function status() {
  if (!R.x) return; const f = frac(), c = chapter(); let l = `Page ${R.pos.p} of ${R.N}`;
  if (R.mode === 'book' && c && R.sec?.chars > 200) { const m = Math.max(1, Math.round((c.end - 1 - f * R.N) * R.sec.chars / 5.7 / 230)); if (m < 400) l = `${m} min left in chapter`; }
  $('#fl').textContent = l; $('#fr').textContent = Math.round(f * 100) + '%';
  $('#bl').textContent = `Page ${R.pos.p} of ${R.N}`; $('#br').textContent = Math.round(f * 100) + '%'; $('#scrub').value = R.pos.p; ribbon(); pinned(); plainSync(); More.watchChapter(more); splMod?.refreshSplit(); Pages.shown();
}
$('#scrub').oninput = (e) => { $('#bl').textContent = `Page ${e.target.value} of ${R.N}`; }; $('#scrub').onchange = async (e) => { const v = +e.target.value, id = R.id; if (v >= R.N) R.slid = id; await jump(v); if (R.id === id) R.look = null; if (v > 1 && v >= R.N && R.id === id && R.x && R.mode !== 'page' && R.k === R.x.count - 1 && R.page < R.pages - 1) turnTo(R.pages - 1, false); }; // the end of the slider is the end of the book, not the top of its last page
const later = { n: 0 }; // the way back after a jump, gone again after a few page turns
function showBack() { const b = $('#goback'), l = R.hist?.at(-1); b.hidden = !l || !$('#sel').hidden || !$('#pens').hidden; if (l) b.textContent = `← Back to page ${l.p}`; }
$('#goback').onclick = () => { const l = R.hist.pop(); later.n = 0; go(l.p, l.o).then(showBack).catch(() => {}); };
const lookedUp = () => { if (R.x && frac() >= 1) R.look = R.id; }; // sent to the last page by a note, a search or the contents: looked up, not read to the end
const jump = (p, o = 0) => { const far = Math.abs(p - R.pos.p) > 2; if (far) { (R.hist ||= []).push({ ...R.pos }); if (R.hist.length > 10) R.hist.shift(); later.n = 0; } showBack(); return go(p, o).then(() => { if (far) lookedUp(); }).catch(() => { wait(''); toast('That page could not be opened'); }); };
let pT; function savePos(now) {
  if (R.x && frac() < 1) R.look = null;
  if (++turned % (SMALL ? 12 : 30) === 0) setTimeout(lean, 900); clearTimeout(pT); const f = () => { const b = S.books.get(R.id); if (!b || !R.x || R.still) return; const n = frac(); const done = n >= 1 && R.look !== R.id && (now || R.slid !== R.id) || !!b.done; /* stays finished until Read again, also when a page is looked up in it; slid to the end only to look: finished when the book is closed there */ if (b.pos?.p === R.pos.p && b.pos?.o === R.pos.o && !!b.done === done) { b.pct = n; R.stay = key(R.pos.p, R.pos.o || 0); return; } if (R.stay === key(R.pos.p, R.pos.o || 0) && !!b.done === done) return; /* not moved since it was last kept: the place that just came from another device is the newer one */ if (done && !b.done) leaveQueue(R.id), Cloud.noteRead(R.id, (e) => { e.d = Date.now(); e.t = b.title; e.k = b.web ? 'a' : 'b'; e.kind = kindOf(b); }); R.stay = key(R.pos.p, R.pos.o || 0); b.pos = { ...R.pos }; b.pct = n; if (done) b.doneAt = b.done ? b.doneAt || b.posAt : Date.now(); b.done = done; b.posAt = b.opened = Date.now(); /* read on in a book left open for days: it is the newest, not the one opened since on the other device */ S.save('books', R.id, b); };
  now ? f() : pT = setTimeout(f, 2500);
}
addEventListener('visibilitychange', () => { if (document.hidden) noteKeep?.(); if (document.hidden && R.id) { savePos(true); const b = S.books.get(R.id); if (b && unsaved(b) && !b.drive.off) saveDrive(R.id); } if (document.hidden) syncNow(); });

/* one pinned page per book, a tap away and a tap back */
const box = (k, v) => { let m = {}; try { m = JSON.parse(localStorage.getItem(k)) || {}; } catch { /* empty */ } if (v === undefined) return m[R.id]; v === null ? delete m[R.id] : m[R.id] = v; mem(k, JSON.stringify(m)); };
function pinned() { const p = R.id && box('ns-pins'), b = $('#pin'); b.hidden = !p; if (p) b.textContent = R.from && R.pos.p === p ? `← page ${R.from.p}` : `Pinned: page ${p}`; }
$('#pin').onclick = async () => { const p = Math.min(R.N, box('ns-pins')), back = R.from && R.pos.p === p ? R.from : null; R.from = back ? null : { ...R.pos }; await go(back ? back.p : p, back ? back.o : 0).catch(() => {}); pinned(); };

/* top bar */
/* the bulb: this page said again in simple words, in the place of the page; tapped again, the original is back */
const plains = new Map(), plainWork = new Map(); // rewritten pages that are switched on; pages being rewritten
const plainKey = (page = R.page) => R.mode === 'page' ? `${R.id}:o${R.pos?.p}` : R.sec ? `${R.id}:${R.k}:${edge(page)}:${edge(page + 1)}:${P.size}:${R.W}` : '';
const plainAt = () => [innerWidth, innerHeight, P.size, P.font, P.lh, P.m, P.just, $('#view').clientHeight].join();
const plainOn = () => plains.size > 0 && plains.has(plainKey());
function plainSync(page) {
  const el = $('#plain'), k = R.id && R.x && (plains.size || plainWork.size) ? plainKey(page) : '', p = plains.get(k), busy = plainWork.has(k); for (const b of document.querySelectorAll('#rd .bulb')) { b.classList.toggle('lit', !!p); b.classList.toggle('busy', busy); b.setAttribute('aria-pressed', !!p); } $('#plainOff').hidden = !p;
  if (!p) { if (!el.hidden) { el.hidden = true; el.replaceChildren(); el._k = ''; } return; }
  const kk = k + plainAt(); if (el._k === kk) return;
  el._k = kk; el.hidden = false; drawPlain(el, p); fitPlain(el, p);
}
function drawPlain(el, p) {
  el.className = 'plain flowc' + (flow.classList.contains('just') ? ' just' : '') + (p.tight && p.at === plainAt() ? ' tight' : ''); if (R.mode === 'book') { el.style.cssText = flow.style.cssText; } else { el.style.cssText = ''; const vr = $('#view').getBoundingClientRect(), w = vr.width, two = twoUp() || (w > 900 && w > vr.height); el.style.setProperty('--cw', (two ? Math.max(160, Math.floor((w - 4 * P.m) / 2) - 4) : Math.max(200, Math.floor(w - 2 * P.m) - 4)) + 'px'); }
  if (p.fs && p.at === plainAt()) el.style.fontSize = p.fs; if (p.fig && p.at === plainAt()) el.style.setProperty('--fig', p.fig); el.replaceChildren(...p.blocks.map((b) => b.fig ? plainFig(b.fig) : b.rows ? plainTable(b, p.at === plainAt()) : h(b.head ? 'h' + b.head : b.li ? 'div' : 'p', { class: b.li ? 'li' : b.sm ? 'sm' : b.first ? 'first' : '' }, b.t))); return el;
}
function plainTable(b, same) { // the rows of the page as they stood, in their columns
  const t = h('table', {}, ...b.rows.map((r) => { const tr = h('tr'); let at = 0; for (const c of r) { if (c.a > at) tr.append(h('td', { colspan: c.a - at })); tr.append(h('td', { colspan: c.z - c.a + 1, class: [c.z > c.a ? 'c' : b.right[c.a] ? 'r' : '', isNum(c.t) ? 'n' : ''].join(' ').trim() }, c.t)); at = c.z + 1; } return tr; })); t._b = b; if (same && b.fs) t.style.fontSize = b.fs; return h('div', { class: 'tb' }, t);
}
function plainFig(at) { // the picture of the page itself, as large as there; --fig makes it smaller when the words need the room, never cut
  const f = R.spans.find((f) => f.tagName === 'FIGURE' && f._pos[0] === at[0] && f._pos[1] === at[1]); if (!f) return ''; const c = f.cloneNode(true), a = f.firstElementChild, z = c.firstElementChild;
  if (a?.offsetHeight) Object.assign(z.style, { width: `calc(var(--fig,1)*${a.offsetWidth}px)`, height: `calc(var(--fig,1)*${a.offsetHeight}px)`, maxHeight: 'none', maxWidth: 'none' }); return c;
}
function fitPlain(el, p) { // never longer than the page itself: the letters shrink a little if they must
  const base = parseFloat(getComputedStyle(el).fontSize), fits = () => el.scrollWidth <= el.clientWidth + 2 && el.scrollHeight <= el.clientHeight + 2; const at = plainAt(); if (p.fs && p.at === at) return; p.fs = ''; p.at = at; p.fig = 1; el.classList.remove('tight');
  for (const t of el.querySelectorAll('.tb > table')) { t.style.fontSize = t._b.fs = ''; for (let k = .84; k > .2 && t.offsetWidth > t.parentNode.clientWidth + 1; k -= .05) t.style.fontSize = t._b.fs = k.toFixed(2) + 'em'; } // a wide table gets smaller letters
  const fig = (v) => { p.fig = v; el.style.setProperty('--fig', v); }, pics = !!el.querySelector('figure'); if (pics) for (const v of [1, .88, .76, .64, .52, .42]) { fig(v); if (fits()) break; } for (let k = 1; k > .3 && !fits(); k -= .03) { if (k < .85) { el.classList.add('tight'); if (pics) fig(.3); } p.fs = (base * k).toFixed(1) + 'px'; el.style.fontSize = p.fs; } p.tight = el.classList.contains('tight');
}
const isNum = (t) => /\d/.test(t) && /^[-+−–~<>≈(]*[$€£¥₹]?\s?[-+−–(]?[\d.,'’:/]+\s?(%|x|bn|m|k|[a-z]{1,2}\d?)?[)*†]*$/i.test(t) || /^([-–—]|n\/?a)$/i.test(t), BUL = /^[•·▪◦‣●■○\uf0b7\uf0a7]\s*/, MARK = /^([-*–—]|\(?\d{1,2}[.)]|\(?[a-z]\))\s+\S/i;
function rowCells(q) { // the cells of one printed row: a clear gap parts them; numbers at its end stand each for themselves
  let l = q.segs; if (!l?.[0]?.map) { l = []; for (const m of q.map || []) { const p = l.at(-1), e = m[2] + m[3], t = q.t.slice(m[0], m[0] + m[1]); if (p && m[2] - p.x1 < 1.6 * q.size) { p.map.push([m[0] - p.i, ...m.slice(1)]); p.t = q.t.slice(p.i, m[0] + m[1]); p.x1 = e; } else l.push({ i: m[0], t, x0: m[2], x1: e, map: [[0, ...m.slice(1)]] }); } if (!l.length) l = [q]; } // a scanned row is a string of words
  const o = []; for (const g of l) {
    const t = g.t.trimEnd(), w = [...t.matchAll(/([$€£¥₹(]\s)?\S+/g)], xs = (i) => { const m = g.map?.findLast((m) => m[0] <= i); return m ? m[2] + m[3] * Math.min(1, (i - m[0]) / (m[1] || 1)) : g.x0 + (g.x1 - g.x0) * i / (t.length || 1); }; let k = w.length; while (k && isNum(w[k - 1][0])) k--;
    const cut = w.length - k > 1 ? w.slice(k).map((m) => m.index) : []; if (!cut.length || cut[0] > 0) cut.unshift(0); cut.forEach((i, n) => { const raw = t.slice(i, cut[n + 1]), c = raw.trim(), a = i + raw.length - raw.trimStart().length; if (c) o.push({ t: c, one: l.length === 1, x0: xs(a), x1: Math.max(xs(a) + 1, a + c.length >= t.length ? g.x1 : xs(a + c.length - 1)) }); });
  } return o;
}
function tableOf(rows) { // columns come from the narrow cells first; a cell over several of them spans them
  const n = rows[0].length, mid = (c) => (c.x0 + c.x1) / 2, m = rows[0].map((_, i) => rows.map((r) => r[i] ? mid(r[i]) : 0).sort((a, b) => a - b)[rows.length >> 1]);
  if (rows.every((r) => r.length === n && r.every((c, i) => c.one || m.every((x, j) => j === i || Math.abs(mid(c) - m[i]) < Math.abs(mid(c) - x))))) return { right: m.map((_, i) => rows.filter((r) => isNum(r[i].t)).length > rows.length / 2), rows: rows.map((r) => r.map((c, i) => ({ t: c.t, a: i, z: i }))) }; // every row is full
  const cols = [], all = rows.flat().sort((a, b) => a.x1 - a.x0 - b.x1 + b.x0), hit = (c) => cols.filter((k) => Math.min(k.x1, c.x1) - Math.max(k.x0, c.x0) > 0);
  for (const c of all) { const k = hit(c); if (!k.length) cols.push({ x0: c.x0, x1: c.x1, l: [c] }); else if (k.length === 1) { k[0].x0 = Math.min(k[0].x0, c.x0); k[0].x1 = Math.max(k[0].x1, c.x1); k[0].l.push(c); } } cols.sort((a, b) => a.x0 - b.x0);
  const wide = (l, k) => Math.max(...l.map((c) => c[k])) - Math.min(...l.map((c) => c[k]));
  return { right: cols.map((k) => k.l.length > 1 && wide(k.l, 'x1') < wide(k.l, 'x0') - 1 || k.l.filter((c) => isNum(c.t)).length > k.l.length / 2), rows: rows.map((r) => { const o = []; for (const c of r) { const k = hit(c), a = cols.indexOf(k[0]), z = cols.indexOf(k.at(-1)), p = o.at(-1); if (p && a <= p.z) { p.t += ' ' + c.t; p.z = Math.max(p.z, z); } else o.push({ t: c.t, a, z }); } return o; }) };
}
function rowBlocks(all) { // Original page: titles, paragraphs, list lines, and tables, which stay as they are
  const rows = all.filter((q) => q.t.trim()), s = rows.map((q) => q.size).sort((a, b) => a - b)[rows.length >> 1] || 11, cells = rows.map(rowCells), edge = Math.max(...rows.map((q) => q.x1)), T = new Map(), far = (a, b) => a.g !== b.g || b.y < a.y || b.y - a.y > 3.5 * Math.max(a.size, s);
  const strong = rows.map((q, i) => { const c = cells[i], w = q.t.split(/\s+/); if (c.length === 2 && (BUL.test(c[0].t) || MARK.test(c[0].t + ' x'))) return false; return c.length > 1 && q.t.length / c.length <= 45 || w.filter(isNum).length >= w.length * .6; });
  for (let i = 0; i < rows.length; i++) { if (!strong[i]) continue; let z = i, n = 1; for (let j = i + 1; j < rows.length && j - z < 4 && !far(rows[j - 1], rows[j]); j++) if (strong[j]) { z = j; n++; } else if (rows[j].t.length > 45) break; // a label or the second line of a cell may stand between
    if (n < 3) continue; const x = Math.min(...rows.slice(i, z + 1).map((q) => q.x0)); while (rows[z + 1] && !far(rows[z], rows[z + 1]) && rows[z + 1].y - rows[z].y < 1.6 * s && rows[z + 1].x0 > x + 2 * s && rows[z + 1].t.length < 45) z++; T.set(i, z); i = z; }
  const o = []; let was = null; for (let i = 0; i < rows.length; i++) {
    if (T.has(i)) { const z = T.get(i); o.push(tableOf(cells.slice(i, z + 1))); i = z; was = null; continue; }
    const q = rows[i], t = q.t.trim(), b = o.at(-1), head = q.size > s * 1.18 && t.length < 90, gap = was && (q.y - was.y > was.size * 1.9 || q.y < was.y - 20), end = !was || gap || b.head || /[.:;!?]$/.test(was.t.trim()), li = !head && (BUL.test(t) || MARK.test(t) && (end || b.li && Math.abs(q.x0 - b.x) < s * .6));
    if (!was || gap || li || head !== !!b.head || b.li && (end || was.x1 < edge - (edge - b.x) * .25) && q.x0 < b.x + s * .5) o.push({ head: head ? 3 : 0, li, x: q.x0, t: '' }); o.at(-1).t += (li ? t.replace(BUL, '• ') : t) + ' '; was = q; }
  return o.map((b) => b.rows ? b : { head: b.head, li: b.li, t: b.t.replace(/([a-z])- (?=[a-z])/g, '$1').replace(/\s+/g, ' ').trim() }).filter((b) => b.rows || b.t);
}
async function plainBlocks(ahead = 0) { // what stands on the screen, piece by piece; pictures and tables stay as they are
  if (R.mode === 'page') { const { rows, text } = await R.x.raw(R.pos.p + ahead); return { blocks: rowBlocks(rows), text }; }
  const by = new Map(), lines = linesNow(ahead), seen = new Map(); for (const q of lines) seen.set(q.n, (seen.get(q.n) || 0) + 1);
  const v = book.getBoundingClientRect(), L = { left: v.left + ahead * R.W, right: v.right + ahead * R.W }, all = [...seen.keys()].sort((a, b) => a - b), cut = (n, side) => { const t = R.spans[n]._t; let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1, [x, i] = nodeAt(R.spans[n], m), l = charLeft(x, i); l != null && l >= side ? hi = m : lo = m + 1; } return lo; };
  const two = /[\p{L}\p{N}]{2}/u, whole = (n, c) => { const t = R.spans[n]._t; while (c > 0 && c < t.length && two.test(t.slice(c - 1, c + 1))) c++; return c; }; // a word cut by the turn of the page stays whole, on the page where it begins
  const joined = (n, el) => { const a = R.spans[n], b = R.spans[n + 1]; return a && b && el.contains(a) && el.contains(b) && two.test(a._t.slice(-1) + b._t[0]) ? b._t.match(/^[\p{L}\p{N}]+/u)[0] : ''; }; // also where that word runs over two pieces
  all.forEach((n, i) => { const s = R.spans[n]; let el = s; while (el.parentNode && el.parentNode !== flow) el = el.parentNode; const fig = s.closest('figure'); if (fig) { by.set(fig, { fig: fig._pos }); return; } const at = i ? 0 : cut(n, L.left), from = i ? 0 : at ? whole(n, at) : joined(n - 1, el).length, end = i === all.length - 1, to = end ? whole(n, cut(n, L.right)) : undefined; if (!by.has(el)) by.set(el, { head: /^H\d$/.test(el.tagName) ? +el.tagName[1] : 0, li: el.classList.contains('li'), sm: el.classList.contains('sm'), cont: at > 0 || (!i && el.contains(R.spans[n - 1] || null)) || /^(H\d|FIGURE)$/.test(el.previousElementSibling?.tagName), t: '', el }); by.get(el).t += s._t.slice(from, to) + (end && to === s._t.length ? joined(n, el) : ''); });
  for (const f of flow.querySelectorAll('figure')) { const q = f.getBoundingClientRect(); if (q.width && q.left < L.right - 1 && q.right > L.left + 1 && !by.has(f)) by.set(f, { fig: f._pos }); }
  const o = [...by].sort(([a], [b]) => a.compareDocumentPosition(b) & 4 ? -1 : 1).map(([, v]) => v).filter((b) => b.fig || (b.t = b.t.replace(/\s+/g, ' ').trim())); return { blocks: o };
}
const plainParts = (words) => { const parts = [[]]; let n = 0; for (const w of words) { const s = (w.head ? '# ' : '') + w.t; for (let i = 0; i < s.length; i += 5400) { const c = s.slice(i, i + 5400); if (n + c.length > 5600) { parts.push([]); n = 0; } parts.at(-1).push(c); n += c.length + 2; } } return parts.map((l) => l.join('\n\n')); };
const wordsIn = (t) => t.split(/\s+/).length, right = (t, from) => t.length >= from.length * .4 && wordsIn(t) >= wordsIn(from) * .6 && wordsIn(t) <= wordsIn(from) * 1.6 + 20; // never half a page, nor one so long that its letters get tiny
const plainJobs = new Map(); let aheadT = 0; // what is being written now: the bulb takes over a page that is on its way
async function plainText(AI, id, parts, still) {
  const b = S.books.get(id), had = await Promise.all(parts.map(async (t) => { const old = await AI.getCached(S, 'rewrite', '', b?.title, t); return old && right(old.text, t) ? old.text : null; })); if (!still()) return null;
  return (await Promise.all(parts.map((t, i) => had[i] || plainJobs.get(t) || (() => { const job = (async () => { const r = await AI.streamExplain({ mode: 'rewrite', text: t, title: b?.title, author: b?.author }); if (!r.whole || !right(r.text, t)) throw { code: 'busy' }; await AI.putCached(S, 'rewrite', '', b?.title, t, r.text, r.left); return r.text; })(); plainJobs.set(t, job); job.catch(() => {}).then(() => plainJobs.delete(t)); return job; })()))).join('\n\n');
}
// While a page is read in simple words, the next one is rewritten, so its bulb answers at once. The last 20 questions of the day are left for the reader.
function plainSoon() {
  clearTimeout(aheadT); if (!R.id || !plainOn()) return;
  aheadT = setTimeout(async () => {
    const id = R.id, k = plainKey(), still = () => R.id === id && plainKey() === k; if (!id || !plainOn() || document.hidden || navigator.onLine === false || plainJobs.size || plainWork.size || (R.mode === 'page' ? R.pos.p >= R.N : R.page + 1 >= R.pages)) return;
    try { const AI = await import('./ai.js'); if (AI.hasConsent() !== true || !still() || (AI.leftToday() ?? 60) <= 20) return; const { blocks } = await plainBlocks(1), words = blocks.filter((b) => !b.fig && !b.rows); if (!still() || words.reduce((n, b) => n + b.t.length, 0) < 60) return; await plainText(AI, id, plainParts(words), still); } catch { /* the bulb asks again */ }
  }, 1500);
}
async function plainTap() {
  const k = plainKey(); if (!R.x || !k) return; if (plains.delete(k)) { plainSync(); readySoon(); return; } if (plainWork.has(k)) return; plainWork.set(k, 1); plainSync();
  const id = R.id, at = plainAt(), done = () => { plainWork.delete(k); if (R.id) plainSync(); }, AI = await import('./ai.js').catch(() => null); if (!AI || R.id !== id || plainKey() !== k) return done(); if (AI.hasConsent() !== true) return done(), sheet('This page in simple words', h('p', {}, 'The words of the page are sent to Google Gemini, which writes them again in simple words. You are asked this only once.'), h('button', { class: 'btn', style: 'width:100%', onclick: () => { AI.setConsent(true); closeSheet(); plainTap(); } }, 'Allow'));
  clearSel(); const got = await plainBlocks().catch(() => null); if (!got || R.id !== id || plainKey() !== k) return done(); const { blocks } = got, words = blocks.filter((b) => !b.fig && !b.rows); if (words.reduce((n, b) => n + b.t.length, 0) < 60) return done(), toast('There are too few words on this page');
  try {
    const said = await plainText(AI, id, plainParts(words), () => R.id === id && plainKey() === k); if (said === null) return done();
    const lists = words.some((w) => w.li), l = said.replace(/\*\*/g, '').split(lists ? /\n\s*\n|\n(?=# |[-*•–] |\d+[.)] )/ : /\n\s*\n|\n(?=# )/).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean).map((t) => { const head = /^#+ /.test(t), li = lists && !head && /^([-*•–]|\d+[.)]) /.test(t); return { head: head ? 3 : 0, li, t: li ? t.replace(/^[-*–] /, '• ') : t.replace(/^#+ /, '') }; }); if (!l.length) throw { code: 'busy' };
    if (l.length === words.length) l.forEach((x, i) => { const w = words[i]; x.sm = w.sm && !x.head; if (w.li && !x.li && !x.head) { x.li = true; const m = w.t.match(/^([•·▪◦‣*–-]|\(?[\da-z]{1,2}[.)])\s/i); if (m) x.t = m[1] + ' ' + x.t; } }); // a list stays a list, a title keeps its size
    const big = words.filter((w) => w.head), now3 = l.filter((x) => x.head); if (big.length === now3.length) now3.forEach((x, i) => x.head = big[i].head); if (words[0].cont && !words[0].li && !l[0].head && !l[0].li) l[0].first = true;
    let out = l; if (blocks.length !== words.length) { // pictures keep their place, also when the paragraphs are cut differently
      out = []; const len = (x) => x.t.length + 1, all = words.reduce((n, x) => n + len(x), 0), now = l.reduce((n, x) => n + len(x), 0), same = l.length === words.length; let at = 0, was = 0, n = 0;
      const upTo = (share) => { while (at < l.length && (same ? at < share : (n + len(l[at]) / 2) / now <= share)) { n += len(l[at]); out.push(l[at++]); } }; let seen = 0;
      for (const x of blocks) if (x.fig || x.rows) { upTo(same ? seen : was / all); out.push(x.rows ? x : { fig: x.fig }); } else { was += len(x); seen++; } out.push(...l.slice(at)); }
    plains.set(k, { blocks: out }); if (plains.size > 60) plains.delete(plains.keys().next().value);
    if (R.id === id && at !== plainAt() && !plainOn()) toast('The page has a new shape now. Tap the bulb again.');
  } catch (e) { if (R.id === id) toast({ offline: 'There is no internet right now.', auth: 'Connect Google Drive first: it is also the key to Gemini.', limit: 'The free limit for today is used up. It works again tomorrow.' }[e?.code] || 'The page could not be rewritten just now. Tap the bulb again.'); }
  plainWork.delete(k); if (R.id) { plainSync(); dropReady(); readySoon(); plainSoon(); }
}
addEventListener('resize', () => { if (plainOn()) setTimeout(() => R.id && plainSync(), 150); });
$('#plainOff').onclick = () => { if (plainOn()) plainTap(); };
async function curPageText() {
  const BM = await import('./bookmind.js');
  if (!R.x) return '';
  if (R.mode === 'page') return BM.getPageText(R, R.pos.p, true);
  const L = book.getBoundingClientRect().left, Ri = L + R.W;
  let out = '';
  for (const s of R.spans || []) {
    if (!s._t) continue;
    const rs = s.getClientRects();
    if (rs.length && rs[rs.length - 1].right > L + 1 && rs[0].left < Ri - 1) out += s._t + ' ';
  }
  const cleaned = BM.cleanText(out);
  return cleaned.length >= 20 ? cleaned : BM.getPageText(R, R.pos.p, true);
}
const aiCtx = () => ({ R, S, h, sheet, closeSheet, toast, copy, connectSheet, openPdf, openBook, jump: (p, o = 0) => { $('#rd').classList.add('clean'); jump(p, o); }, onClose: (f) => { onClose = f; } });
const splitCtx = () => ({ R, S, h, toast, chapter, connectSheet, syncSoon, pageText: curPageText, relayout: () => R.mode === 'book' ? relayout() : showPage(), jump: (p, o = 0) => { $('#rd').classList.add('clean'); jump(p, o); } });
const openTableAi = () => import('./tableai.js').then(async (m) => m.openTableExplain(aiCtx(), await m.extractPageTables(R, R.pos.p)));
const openRecap = () => import('./recap.js').then((m) => m.openRecap(aiCtx()));
const openBookMap = (id = R.id) => import('./bookmap.js').then((m) => m.openBookMap(aiCtx(), id));
const openConcepts = () => getCon().then((Con) => Con.openConceptSheet({ S, More, h, sheet, closeSheet, copy, toast, paintMarks, setBack: (f) => { sheetBack = f; }, openBook: (id, at) => { if (R.id === id) { $('#rd').classList.add('clean'); jump(at.p, at.o || 0); } else { if (R.id) closeBook(true); openBook(id, at); } } }));
const toggleSplit = (tab = 'notes') => getSpl().then((Spl) => { if (!Spl.canSplit()) return toast('Turn your tablet sideways for split-screen notes'); Spl.toggleSplit(splitCtx(), tab); chrome(); });
async function ensurePod() {
  if (podInst) return podInst;
  const { createPodcastPlayer } = await getPod();
  return podInst = createPodcastPlayer({ R, S, h, Native, toast, getRate: () => rate, setRate: (v) => { rate = v; mem('ns-rate', v); chrome(); }, getNap: () => nap, setNap: (v) => { nap = v; }, onSeekPage: (p, o) => go(p, o), onStop: () => { if (R.id) { paintMarks(); chrome(); } }, keepAwake: (on) => { if (on || (!scanning && !importing)) Native.awake(on); } });
}
async function togglePodcast() {
  if (R.speak && !R.speak.pod) { stopListen(); return; }
  const p = await ensurePod();
  if (p.isActive()) { p.stop(); chrome(); return; }
  stopListen();
  if (R.mode !== 'book') await setMode('book');
  if (!R.id) return;
  $('#rd').classList.add('clean');
  p.start();
  chrome();
}
async function understandSheet(selectedText = '', sel = null) {
  if (!R.id || !R.x) return;
  const [U, BM] = await Promise.all([getUnd(), import('./bookmind.js')]);
  const selObj = sel || (selectedText && held?.q === selectedText ? held : null);
  const cleanSelText = selectedText ? BM.cleanSel(selectedText) : '';
  const pageText = curPageText;
  const prevText = async () => R.pos.p <= 1 ? '' : BM.getPageText(R, R.pos.p - 1, true);
  const highlightQuote = (q) => {
    if (R.mode !== 'book' || !q) return;
    const needle = q.slice(0, 36).toLowerCase();
    for (const s of R.spans || []) {
      if (s._t && s._t.toLowerCase().includes(needle)) {
        s.classList.add('find');
        setTimeout(() => s.classList.remove('find'), 2200);
        break;
      }
    }
  };
  const savePageNote = (quote, noteBody, at = null) => {
    const p = at?.p || R.pos.p, o = at?.o ?? (R.pos.o || 0);
    const p2 = at?.p2 || p, o2 = at?.o2 ?? (o + Math.min(80, quote.length));
    S.save('marks', S.id(), { t: 'hl', book: R.id, p, o, p2, o2, q: quote.slice(0, 240), c: 'y', n: noteBody, at: Date.now() });
    paintMarks(); splMod?.refreshSplit();
  };
  U.openUnderstand({ R, S, h, sheet, closeSheet, toast, copy, getDict, chapter, pageText, prevText, highlightQuote, savePageNote, onClose: (fn) => { onClose = fn; }, connectSheet, stopListen }, cleanSelText, selObj);
}
// Explain inside a lesson: the lesson is the book, and its own words around the selection are the context
window.__explain = async (text, m = {}) => {
  const [U, BM] = await Promise.all([getUnd(), import('./bookmind.js')]), t = BM.cleanSel(text); if (!t) return;
  const c = { before: BM.clip(m.before || '', 1500), after: BM.clip(m.after || '', 800), about: BM.clip([m.chapter ? `A lesson from a course in simple words, part "${m.chapter}".` : '', m.about || ''].filter(Boolean).join(' '), 1500), toc: '', where: '', related: [], curText: [m.before, t, m.after].filter(Boolean).join(' ') };
  U.openUnderstand({ R: { id: '', N: 1, pos: { p: 1 } }, S, h, sheet, closeSheet, toast, copy, getDict, chapter: () => m.chapter ? { t: m.chapter } : null, pageText: async () => c.curText, prevText: async () => '', book: { title: m.title || 'Course', author: m.author || '' }, context: c, news: m.news, onClose: (fn) => { onClose = fn; }, connectSheet, stopListen }, t, null);
};
const warmAi = () => { if (!$('#rd').classList.contains('clean')) import('./ai.js').then((AI) => AI.warm()).catch(() => {}); };
function chrome() {
  const speaking = !!(R.speak || podInst?.isActive());
  const wideLand = innerWidth > 900 && innerWidth > innerHeight;
  $('#listen').replaceChildren(ib(speaking ? 'stop' : 'play', speaking ? 'Stop listening' : 'Listen', togglePodcast, speaking ? 'on' : ''), h('button', { class: 'chip', 'aria-label': 'Reading speed', onclick: voiceSpeed }, rate + '×'), speaking ? h('button', { class: 'chip', 'aria-label': 'Sleep timer', onclick: napNext }, nap === 'ch' ? 'Stops at chapter end' : nap ? `Stops in ${nap} min` : 'Sleep timer') : null); [...$('#listen').childNodes].forEach((n) => n.nodeType === 3 && n.remove());
  $('#lock').hidden = !Lock.can(); $('#top').replaceChildren(ib('back', 'Library', closeBook), h('b', {}, S.books.get(R.id)?.title || ''), R.mode === 'page' ? ib('fit', box('ns-zoom') ? 'Whole page' : 'Fit text and keep zoom', keepZoom, box('ns-zoom') ? 'on' : '') : null, R.mode === 'page' ? ib('pen', 'Draw on page', () => { $('#rd').classList.add('clean'); setTool(R.tool ? null : 'pen'); }) : null, wideLand ? ib('split', 'Split-screen notes', () => toggleSplit('notes'), splMod?.isSplitOpen() ? 'on' : '') : null, ib('bulb', 'This page in simple words', plainTap, 'bulb'), ib('search', 'Search', findSheet), ib('mark', 'Bookmark', bookmark, 'mk'), ib('list', 'Contents and notes', listSheet), ib('aa', 'Display settings', aaSheet));
  [...$('#top').childNodes].forEach((n) => n.nodeType === 3 && n.remove()); ribbon(); plainSync();
}
// the first word of page n of the section on screen (halving the search: pages follow each other in the text)
function edge(n) {
  if (n <= 0) return key(R.sec.a, 0); if (n >= R.pages) return key(R.sec.b + 1, 0);
  const L = book.getBoundingClientRect().left - book.scrollLeft + n * R.W - 1, sp = R.spans; let a = 0, z = sp.length;
  while (a < z) { const m = (a + z) >> 1; let q = m, r; while (q < z && !(r = sp[q].getClientRects()[0])) q++; if (q >= z || r.left >= L) z = m; else a = q + 1; }
  return sp[a] ? key(sp[a]._pos[0], sp[a]._pos[1]) : key(R.sec.b + 1, 0);
}
const nextKey = () => edge(R.page + 1);
// the bookmarks on the page you see
function here() { const l = S.marksOf(R.id, 'bm'); if (R.mode === 'page') return l.filter((m) => m.p === R.pos.p); if (!l.length || !R.sec) return []; const i = edge(R.page), z = edge(R.page + 1), at = key(R.pos.p, R.pos.o || 0); return l.filter((m) => { const k = key(m.p, m.o || 0); return k === at || (k >= i && k < z); }); }
function ribbon() { if (!R.x || !(R.mode === 'page' || R.sec)) return; const on = here().length > 0, b = $('#top .mk'); $('#ribbon').hidden = !on; b?.classList.toggle('kept', on); b?.setAttribute('aria-pressed', on); }
function bookmark() {
  const m = here(); if (m.length) { m.forEach((x) => S.remove('marks', x.id)); toast('Bookmark removed'); } else { toast('Bookmark set. All your bookmarks are in the list at the top.'); const s = R.mode === 'book' && R.spans.find((q) => q._t && key(q._pos[0], q._pos[1] + q._pos[2]) > key(R.pos.p, R.pos.o)); S.save('marks', S.id(), { t: 'bm', book: R.id, p: R.pos.p, o: R.mode === 'book' ? R.pos.o : 0, q: s ? s.parentNode.textContent.slice(0, 90) : '', at: Date.now() }); }
  ribbon();
}

/* popup helper (shared by dictionary and in-place footnotes) */
function showPopup(at, ...kids) {
  const box = $('#def'); box.replaceChildren(...kids); box.hidden = false; box.scrollTop = 0;
  const v = $('#rd').getBoundingClientRect(), ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), up = at.top - v.top - 14, down = v.bottom - at.bottom - 100, above = !(ios && down > 150) && (up > 190 || up > down);
  box.style.maxHeight = Math.min(260, Math.max(90, above ? up : down)) + 'px'; const bw = box.offsetWidth, bh = box.offsetHeight;
  box.style.left = Math.max(8, Math.min(v.width - bw - 8, (at.left + at.right) / 2 - v.left - bw / 2)) + 'px'; box.style.top = (above ? at.top - v.top - bh - 8 : at.bottom - v.top + (ios ? 26 : hasSel() ? 32 : 8)) + 'px';
}

/* gestures in book view */
// The sheet hangs on the finger: it starts from rest where the turn began, and when let go it flies on at the speed the finger had
const SLACK = 16, reach = (W) => W * .8 - SLACK;
const carried = (dir, dx, W) => Math.max(0, Math.min(1, ((dir > 0 ? -dx : dx) - SLACK) / reach(W)));
const pace = (d, e) => { const t = e.timeStamp || performance.now(); (d.way ||= []).push([t, e.clientX]); while (d.way.length > 2 && t - d.way[0][0] > 90) d.way.shift(); };
function letGo(d, ctrl, dx, dt, W) {
  const w = d.way || [], a = w[0], z = w.at(-1), span = a && z ? z[0] - a[0] : 0, speed = (span > 8 ? (z[1] - a[1]) / span : dx / dt) * (d.dir > 0 ? -1 : 1), p = ctrl.progress; // px a millisecond, on the way of the turn
  const on = speed > .3 ? Math.abs(dx) > 20 : speed < -.1 ? false : (d.dir > 0 ? -dx : dx) > Math.min(60, W * .15), /* a short, calm swipe is a swipe too; pulling back takes it back */ left = on ? 1 - p : p, ms = Math.max(170, Math.min(420, 460 * Math.sqrt(left))), v = Math.max(0, on ? speed : -speed) / reach(W) * ms / Math.max(.05, left);
  on ? ctrl.commit(ms, v) : ctrl.abort(ms, v);
}
let drag = null;
book.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.button) return; drag = { x: e.clientX, y: e.clientY, t: Date.now(), sel: hasSel(), id: e.pointerId, mouse: e.pointerType === 'mouse' };
  // Android selects a word on press and hold; do it here if the browser did not
  // A finger that slides a little while it presses is still pressing: a page that began to turn goes back flat and the word is picked
  const d = drag; if (!d.mouse) setTimeout(() => { if (drag !== d || (d.on ? d.far > 34 || Date.now() - d.last < 120 : d.far > 24)) return;
    if (plainOn()) { d.word = true; return toast(ORIGINAL()); }
    if (d.on) { d.on = false; d.ctrl?.cancel(); d.ctrl = null; snapping = 0; book.scrollLeft = R.page * R.W; } d.word = true;
    if (R.grow || hasSel()) clearSel(); const pic = e.target.closest?.('figure')?._b; if (pic?.whole && !pic.rows?.some((r) => r.t.length > 1)) { drag = null; if (Lock.on()) return; R.pos = { p: pic.p, o: 0 }; return scanSheet(); }
    d.lines = linesNow(); d.base = wordNear(d.x, d.y, d.lines); if (d.base) { choose(d.base, d.base); if (P.haptic) try { navigator.vibrate?.(8); } catch { /* fine */ } } }, 430); });
// Android's own selecting stays out of the page: it differs from phone to phone, moves the page and drops words. The app chooses the words itself.
book.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault();
  if (e.touches.length > 1 && drag && !drag.word) { const d = drag; drag = null; if (d.ctrl) d.ctrl.abort(150, 0); else if (d.on) turnTo(R.page, true); } // two fingers never turn a page
}, { passive: false });
book.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || drag.mouse) return;
  if (drag.word) { if (drag.base && (drag.slid ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10)) choose(drag.base, wordNear(e.clientX, e.clientY, drag.lines)); return; }
  if (hasSel()) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, far = Math.hypot(dx, dy); if (Math.abs(far - (drag.was || 0)) > 3) { drag.was = far; drag.last = Date.now(); } drag.far = Math.max(drag.far || 0, far);
  if (Lock.on()) return; // only words can be held
  if (!drag.on) {
    if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) && Date.now() - drag.t < 400) {
      Tmod?.finishNow(); // a turn still on its way ends first, then this one starts from the page it left
      drag.on = true;
      const dir = dx < 0 ? 1 : -1;
      drag.dir = dir;
      const st = Tmod ? Tmod.effectiveStyle(P.turn) : 'none', from = R.page, to = from + dir;
      if (st !== 'none' && to >= 0 && to < R.pages) { // into another chapter it turns on letting go
        const o = sheets(dir, st); if (o.back) o.front = pageCopy(to, null); else if (o.two) o.rear = pageCopy(to, dir > 0 ? 'left' : 'right');
        snapping = Date.now() + 6e4; book.scrollLeft = to * R.W; plainSync(to);
        const grabY = Math.max(0.05, Math.min(0.95, (e.clientY - book.getBoundingClientRect().top) / (book.clientHeight || 1)));
        drag.ctrl = Tmod.startTurn({ view: $('#view'), style: st, dir, ...o, grabY,
          onCommit: () => { hapticTick(); turnTo(to, false); },
          onCancel: () => { snapping = Date.now() + 80; book.scrollLeft = from * R.W; plainSync(); readySoon(); } });
      }
    } else return;
  }
  if (drag.ctrl) {
    pace(drag, e); drag.ctrl.set(carried(drag.dir, dx, R.W));
  } else {
    book.scrollLeft = R.page * R.W - dx;
  }
});
const up = (e) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag, dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(1, Date.now() - d.t); drag = null;
  if (e.type === 'pointercancel') { if (d.ctrl) d.ctrl.abort(150); else if (d.on) turnTo(R.page, true); return; }
  if (d.word) return;
  if (d.ctrl) {
    letGo(d, d.ctrl, dx, dt, R.W); return;
  }
  if (d.on) { if (Math.abs(dx) > 40) { const s = Math.sign(-dx); if (R.page + s < 0 && R.k === 0) turnTo(0, true); else turn(s); } else turnTo(R.page, true); return; }
  if (d.sel) { if (Math.hypot(dx, dy) < 12) d.mouse ? setTimeout(() => { if (!hasSel()) clearSel(); }, 0) : clearSel(); return; }
  if (Date.now() - d.t > 450 || Math.hypot(dx, dy) > 12 || hasSel()) return; if (Lock.on()) return hideDef();
  if (R.grow) { const c = spotAt(e.clientX, e.clientY); if (c) growTo(...c); return; }
  if (!$('#def').hidden) { hideDef(); return; }
  if (plainOn()) return void $('#rd').classList.toggle('clean'); // what lies unseen under the rewritten page is not to be tapped
  const fn = e.target.closest?.('.fn'); if (fn && fn.dataset.fn) { showPopup(fn.getBoundingClientRect(), h('b', {}, 'Note ' + fn.textContent), h('p', {}, fn.dataset.fn)); return; }
  if (lensMod?.handleLensTap(e.target, { showPopup, h, explainTerm: (t) => understandSheet(t) })) return;
  const m = e.target.closest?.('mark[data-id]'); if (m) return noteSheet(m.dataset.id, false, m.parentNode.closest?.('mark[data-id]')?.dataset.id || m.querySelector('mark[data-id]')?.dataset.id);
  const f = e.target.closest?.('figure');
  if (f && !f._b.src && $('#rd').classList.contains('clean')) { R.pos = { p: f._b.p, o: f._b.o }; setMode('page'); return toast('Original page. Pinch to zoom. Switch back in the menu.'); }
  $('#rd').classList.toggle('clean'); warmAi();
};
book.addEventListener('pointerup', up); book.addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { if (!R.id || !$('#sheet').hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); turn(1); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); } });

/* highlights and notes */
const hasSel = () => { const s = getSelection(); return s && !s.isCollapsed && flow.contains(s.anchorNode); };
function clearSel() { $('#sel').hidden = true; hideEnds(); pulling = null; $('#rd').classList.remove('choosing'); pick = null; if (R.grow) { R.grow = null; queueMicrotask(paintMarks); } svg.querySelectorAll('.pick').forEach((x) => x.remove()); hideDef(); const s = getSelection(); if (s && flow.contains(s.anchorNode)) s.removeAllRanges(); }
function nodeAt(span, off) { const w = document.createTreeWalker(span, 4); let n, l = null; while ((n = w.nextNode())) { l = n; if (off < n.length) return [n, off]; off -= n.length; } return [l, l ? l.length : 0]; }
const charLeft = (n, i) => { const r = document.createRange(); r.setStart(n, Math.min(i, Math.max(0, n.length - 1))); r.setEnd(n, Math.min(n.length, i + 1)); const c = r.getClientRects(); return c.length ? c[c.length - 1].left : null; };
// a selection dragged past the edge would run on to the end of the chapter: it stops at the page on the screen
function fitSel() {
  if (!hasSel() || !R.spans?.length) return; const s = getSelection(), g = s.getRangeAt(0), b = book.getBoundingClientRect(), T = R.spans.filter((x) => x._t);
  const cut = (x, side) => { let lo = 0, hi = x._t.length; while (lo < hi) { const m = (lo + hi) >> 1, [n, i] = nodeAt(x, m), l = charLeft(n, i); l != null && l >= side ? hi = m : lo = m + 1; } return lo; }; // first letter at or past this side
  const first = (side) => { let lo = 0, hi = T.length; while (lo < hi) { const m = (lo + hi) >> 1, c = T[m].getClientRects(); c.length && c[c.length - 1].right > side ? hi = m : lo = m + 1; } return lo; };
  const a = T[first(b.left + 1)], zi = first(b.right), z = T[zi] || T[T.length - 1]; if (!a) return;
  const pg = document.createRange(), ai = cut(a, b.left), zo = cut(z, b.right); pg.setStart(...nodeAt(a, ai)); zo ? pg.setEnd(...nodeEnd(z, zo)) : zi > 0 ? pg.setEnd(...nodeEnd(T[zi - 1], T[zi - 1]._t.length)) : 0;
  const lo = g.compareBoundaryPoints(Range.START_TO_START, pg) < 0, hi = g.compareBoundaryPoints(Range.END_TO_END, pg) > 0; if (!lo && !hi) return;
  const f = document.createRange(); f.setStart(...(lo ? [pg.startContainer, pg.startOffset] : [g.startContainer, g.startOffset])); f.setEnd(...(hi ? [pg.endContainer, pg.endOffset] : [g.endContainer, g.endOffset])); if (!f.collapsed) { s.removeAllRanges(); s.addRange(f); }
}
const nodeEnd = (span, off) => { const [n, i] = nodeAt(span, off - 1); return [n, i + 1]; };
// Letters of scripts that put spaces between words: a passage always takes in whole words of these
const LETTER = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Devanagari}\p{Script=Arabic}\p{M}\p{N}'’]/u;
const textSpan = (n, d) => { for (n += d; R.spans[n]; n += d) if (R.spans[n]._t) return n; return -1; };
// does a word, a number or an amount go on from the left piece into the right one? well-known, don't, 1,250, 12%, ₹500; a dash (—, –) or a slash parts two words
const inWord = (a, b) => { const l = a.slice(-3), r = b.slice(0, 3), x = l.at(-1) || '', y = r[0] || '';
  return (LETTER.test(x) && LETTER.test(y)) || (/\d[.,:]$/.test(l) && /\d/.test(y)) || (/\d$/.test(l) && /^([.,:]\d|%|\p{Sc}(?!\d))/u.test(r)) || (/[\p{L}\p{M}\p{N}'’][-‐‑]$/u.test(l) && /^[\p{L}\p{N}]/u.test(r)) || (/[\p{L}\p{M}\p{N}'’]$/u.test(l) && /^[-‐‑][\p{L}\p{N}]/u.test(r)) || (/\p{Sc}$/u.test(l) && /^[.,]?\d/.test(r)); };
const midWord = (t, i) => inWord(t.slice(0, i), t.slice(i)) || inWord(t.slice(0, i + 1), t.slice(i + 1)); // a sign that belongs to the word beside it
function wordEnds(a, i, z, j) { // span and letter where it begins, span and letter where it ends
  const T = R.spans, t = (n) => T[n]._t;
  while (a < z || i < j) { if (i >= t(a).length) { const n = textSpan(a, 1); if (n < 0 || n > z) break; a = n; i = 0; } else if (/\s/.test(t(a)[i])) i++; else break; }
  while (z > a || j > i) { if (j <= 0) { const n = textSpan(z, -1); if (n < a) break; z = n; j = t(z).length; } else if (/\s/.test(t(z)[j - 1])) j--; else break; }
  // the letters around an end, also over the seam of a line, tell whether it stands inside a word or a number
  const kin = (n, m) => m >= 0 && T[n].parentNode === T[m].parentNode;
  for (let k = 0; k < 40; k++) { if (i > 0) { if (!inWord(t(a).slice(0, i), t(a).slice(i))) break; i--; } else { const n = textSpan(a, -1); if (!kin(a, n) || !inWord(t(n), t(a))) break; a = n; i = t(n).length - 1; } }
  for (let k = 0; k < 40; k++) { if (j < t(z).length) { if (!inWord(t(z).slice(0, j), t(z).slice(j))) break; j++; } else { const n = textSpan(z, 1); if (!kin(z, n) || !inWord(t(z), t(n))) break; z = n; j = 1; } }
  return [a, i, z, j];
}
function wholeWords(...e) {
  const [a, i, z, j] = wordEnds(...e), T = R.spans, t = (n) => T[n]._t;
  let q = ''; for (let n = a; n <= z; n++) if (T[n]._t) q += t(n).slice(n === a ? i : 0, n === z ? j : undefined);
  return q.trim() ? { p: T[a]._pos[0], o: T[a]._pos[1] + i, p2: T[z]._pos[0], o2: T[z]._pos[1] + j, q: q.trim().slice(0, 4000) } : null;
}
// Android drops the word that was pressed as soon as the finger slides backwards from it: it is remembered until the finger is off and the handles are used
let pressed = null; document.addEventListener('contextmenu', (e) => { if (!book.contains(e.target)) return; if (drag && !drag.mouse) pressed = { word: null }; else if (pressed) pressed.off = true; }, true);
function selLetters() {
  if (!hasSel()) return null; const r = getSelection().getRangeAt(0); let a = -1, z = -1, ai = 0, zj = 0;
  for (let n = 0; n < R.spans.length; n++) { const s = R.spans[n]; if (!s._t || !r.intersectsNode(s)) continue; const t = document.createRange(); t.selectNodeContents(s); let i = 0, j = s._t.length;
    if (s.contains(r.startContainer)) { t.setEnd(r.startContainer, r.startOffset); i = t.toString().length; t.selectNodeContents(s); }
    if (s.contains(r.endContainer)) { t.setEnd(r.endContainer, r.endOffset); j = t.toString().length; }
    if (j <= i) continue; if (a < 0) { a = n; ai = i; } z = n; zj = j; }
  return a < 0 ? null : [a, ai, z, zj];
}
function selRange() {
  const l = selLetters(); if (!l) return null; let [a, ai, z, zj] = l; const w = pressed?.word; if (pressed && !w) pressed.word = [R.spans, a, ai, z, zj]; else if (w && w[0] === R.spans) { if (w[1] < a || (w[1] === a && w[2] < ai)) [, a, ai] = w; if (w[3] > z || (w[3] === z && w[4] > zj)) [, , , z, zj] = w; }
  return wholeWords(a, ai, z, zj);
}
// A passage that runs on to the next page: its beginning is kept, the page turns, and a tap on the last word ends it
async function growSel() {
  const r = selRange() || held; if (!r || !R.x || R.mode !== 'book') return; const was = key(R.pos.p, R.pos.o); R.grow = { ...r }; held = R.grow; getSelection().removeAllRanges(); hideDef(); paintMarks();
  await turn(1); if (!R.grow || key(R.pos.p, R.pos.o) === was) return;
  const n = R.spans.findIndex((s) => s._t && key(s._pos[0], s._pos[1] + s._t.length) > key(R.pos.p, R.pos.o)); if (n < 0) return;
  const s = R.spans[n], from = Math.max(0, R.pos.o - s._pos[1]), stop = s._t.slice(from).search(/[.!?]["”’)]*(\s|$)/); await growTo(n, stop >= 0 ? from + stop + 1 : s._t.length); toast('Now tap the last word');
}
async function growTo(n, j) { // the passage ends at this letter
  while (j > 1 && /\s/.test(R.spans[n]._t[j - 1])) j--;
  const g = R.grow, w = g && wholeWords(n, Math.max(0, j - 1), n, j); if (!w || key(w.p2, w.o2) <= key(g.p, g.o)) return false; let q = '';
  for (let p = g.p; p <= w.p2; p++) { const t = (await R.x.raw(p)).text; q += t.slice(p === g.p ? g.o : 0, p === w.p2 ? w.o2 : undefined) + ' '; } if (R.grow !== g) return false;
  held = R.grow = { p: g.p, o: g.o, p2: w.p2, o2: w.o2, q: q.replace(/([a-z])-\s+(?=[a-z])/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 4000) }; paintMarks(); $('#sel').hidden = false; seat(); return true;
}
function spotAt(x, y) { // which letter of which span is under the finger
  const c = document.caretRangeFromPoint?.(x, y), e = c?.startContainer; if (e?.nodeType !== 3 || !flow.contains(e)) return null;
  const n = R.spans.findIndex((s) => s._t && s.contains(e)); if (n < 0) return null; const t = document.createRange(); t.selectNodeContents(R.spans[n]); t.setEnd(e, c.startOffset); return [n, Math.min(R.spans[n]._t.length, t.toString().length + 1)];
}
// The bar stands where the chosen words are not, so the last lines of a page can be reached too
function seat() {
  const el = $('#sel'); if (el.hidden) return; placeEnds(); el.querySelector('.more').hidden = R.mode === 'page' || (R.k >= R.x.count - 1 && R.page >= R.pages - 1); const v = $('#rd').getBoundingClientRect(), all = R.mode === 'page' ? [...svg.querySelectorAll('.pick')].map((x) => x.getBoundingClientRect()) : R.grow ? [...flow.querySelectorAll('mark.grow')].flatMap((x) => [...x.getClientRects()]) : hasSel() ? [...getSelection().getRangeAt(0).getClientRects()] : [];
  const on = all.filter((q) => q.width && q.right > v.left + 1 && q.left < v.right - 1); el.classList.remove('moving'); if (!on.length) return; const need = el.offsetHeight + 24;
  el.classList.toggle('up', Math.max(...on.map((q) => q.bottom)) > v.bottom - need && Math.min(...on.map((q) => q.top)) > v.top + need);
}
/* choosing words with the finger: always whole words, always the line nearest to the finger, always on this page */
function linesNow(ahead = 0) { // every piece of a line on the screen (or on a page further on)
  const v = book.getBoundingClientRect(), b = { left: v.left + ahead * R.W, right: v.right + ahead * R.W }, o = [], T = R.spans; let lo = 0, hi = T.length; const last = (s) => { const c = s.getClientRects(); return c.length ? c[c.length - 1].right : null; };
  while (lo < hi) { let m = (lo + hi) >> 1, q = m, x = null; while (q < hi && (x = last(T[q])) === null) q++; if (q >= hi) hi = m; else if (x > b.left + 1) hi = m; else lo = q + 1; }
  let past = 0; for (let n = Math.max(0, lo - 40); n < T.length && past < 40; n++) { if (!T[n]._t?.trim()) continue; let on = false, right = false; for (const q of T[n].getClientRects()) { if (q.left >= b.right - 1) right = true; if (q.width && q.right > b.left + 1 && q.left < b.right - 1) { on = true; o.push({ n, l: q.left, r: q.right, t: q.top, b: q.bottom }); } } past = on ? 0 : right ? past + 1 : past; }
  return o;
}
const SIGN = /[\p{L}\p{M}\p{N}]/u;
function letterIn(n, x, y) { // the letter of this span under (or nearest to) a place on its line
  const w = document.createTreeWalker(R.spans[n], 4), g = document.createRange(); let t, at = 0, best = 0, far = 1e9;
  while ((t = w.nextNode())) { for (let i = 0; i < t.length; i++) { g.setStart(t, i); g.setEnd(t, i + 1); for (const q of g.getClientRects()) { const d = Math.max(0, q.top - y, y - q.bottom) * 40 + Math.max(0, q.left - x, x - q.right); if (d < far) { far = d; best = at + i; } if (!d) return best; } } at += t.length; }
  return best;
}
function wordNear(x, y, lines) { // [span, letter, span, letter]: first and last letter of the word nearest to the finger
  const b = book.getBoundingClientRect(), mid = b.left + b.width / 2, side = twoUp() ? lines.filter((q) => (q.l + q.r) / 2 < mid === x < mid) : lines; let r = null, far = 1e9;
  for (const q of side.length ? side : lines) { const d = Math.max(0, q.t - y, y - q.b) * 40 + Math.max(0, q.l - x, x - q.r); if (d < far) { far = d; r = q; } } if (!r) return null;
  const t = R.spans[r.n]._t; let i = Math.min(t.length - 1, letterIn(r.n, Math.max(r.l + .5, Math.min(r.r - .5, x)), (r.t + r.b) / 2)), k = i; while (k >= 0 && !SIGN.test(t[k]) && !(k === i && midWord(t, i))) k--; if (k < 0) { k = i; while (k < t.length && !SIGN.test(t[k])) k++; } if (k >= t.length) k = i; if (/\s/.test(t[k])) return null;
  return wordEnds(r.n, k, r.n, k + 1);
}
function choose(p, q) { // from one word to another, whichever comes first
  if (!p || !q || !R.spans[p[0]] || !R.spans[q[0]]) return; const less = (a, i, z, j) => a < z || (a === z && i < j), [a, i] = less(p[0], p[1], q[0], q[1]) ? p : q, [z, j] = less(p[2], p[3], q[2], q[3]) ? [q[2], q[3]] : [p[2], p[3]];
  getSelection().setBaseAndExtent(...nodeAt(R.spans[a], i), ...nodeEnd(R.spans[z], j)); book.scrollLeft = R.page * R.W;
}
// the two handles under a chosen passage, in Book view and on the original page
let pulling = null; const ends = ['a', 'z'].map((k) => { const e = h('div', { class: 'hd ' + k, hidden: true, role: 'slider', 'aria-label': k === 'a' ? 'Start of the passage' : 'End of the passage' }); $('#view').append(e); return e; });
function hideEnds() { ends.forEach((e) => { e.hidden = true; }); }
function placeEnds() {
  const v = $('#view').getBoundingClientRect(), l = (R.mode === 'page' ? [...svg.querySelectorAll('.pick')].map((x) => x.getBoundingClientRect()) : hasSel() && !R.grow ? [...getSelection().getRangeAt(0).getClientRects()] : []).filter((q) => q.width > .5 && q.right > v.left && q.left < v.right); if (!l.length) return hideEnds();
  const f = l[0], z = l[l.length - 1]; for (const [e, x, y] of [[ends[0], f.left - 34, f.bottom], [ends[1], z.right - 10, z.bottom]]) { e.hidden = false; e.style.left = x - v.left + 'px'; e.style.top = Math.min(y - v.top, v.height - 26) + 'px'; }
}
ends.forEach((el, side) => {
  el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); if (pulling) return; const r = el.getBoundingClientRect(), tip = { x: r.left + (side ? 10 : 34), y: r.top - 9 }, o = { id: e.pointerId, side, dx: tip.x + (side ? -2 : 2) - e.clientX, dy: tip.y - e.clientY };
    if (R.mode === 'page') { if (!pick) return; const { raw } = pick, k = side ? pick.a : pick.b - 1, r = raw.rows.find((q) => k >= q.o && k <= q.o + q.t.length); if (!r) return; o.fix = wordOn(raw, r, k - r.o) || [k, k + 1]; } else { const g = selEnds(); if (!g) return; o.lines = linesNow(); o.fix = side ? wordEnds(g[0], g[1], g[0], g[1] + 1) : wordEnds(g[2], g[3] - 1, g[2], g[3]); }
    pulling = o; try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } $('#rd').classList.add('choosing'); hideDef();
  });
  el.addEventListener('pointermove', (e) => {
    const o = pulling; if (!o || o.id !== e.pointerId) return; const x = e.clientX + o.dx, y = e.clientY + o.dy;
    if (R.mode === 'page') { const w = pick && pageWord(x, y); if (w) { pick.a = Math.min(o.fix[0], w[0]); pick.b = Math.max(o.fix[1], w[1]); showPick(); } return; }
    choose(o.fix, wordNear(x, y, o.lines)); placeEnds();
  });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => { if (!pulling || pulling.id !== e.pointerId) return; pulling = null; $('#rd').classList.remove('choosing'); R.mode === 'page' ? showPick() : settle(); });
});
function selEnds() { // where the chosen passage begins and ends, in spans and letters
  return selLetters();
}
let held = null;
function addHl(c, u, keep) {
  const r = R.grow || selRange() || held; if (!r) return; const old = S.marksOf(R.id, 'hl').find((m) => !!m.u === !!u && m.p === r.p && m.p2 === r.p2 && m.o === r.o && m.o2 === r.o2); let id = old?.id;
  if (!old) S.save('marks', id = S.id(), { t: 'hl', book: R.id, ...r, c, ...(u ? { u: true } : {}), n: '', at: Date.now() }); else if (old.c !== c && !keep) S.save('marks', id, { ...old, c, at: Date.now() }); else if (!keep && !old.n) { S.remove('marks', id); id = null; } // the same button again takes it off
  clearSel(); paintMarks(); splMod?.refreshSplit(); if (R.mode === 'page') drawInk(); return id;
}
const press = (e) => e.preventDefault(); // keep the selection while a button is pressed
$('#sel').append(...Object.entries(COL).map(([c, l]) => h('button', { class: 'dot ' + c, 'aria-label': 'Highlight ' + l, onpointerdown: press, onmousedown: press, onclick: () => addHl(c) })), h('button', { class: 't', style: 'text-decoration:underline;text-decoration-thickness:3px;text-decoration-color:#d1382c;text-underline-offset:4px;font-size:19px', 'aria-label': 'Underline', onpointerdown: press, onmousedown: press, onclick: () => addHl('r', true) }, 'U'), h('button', { class: 't', onpointerdown: press, onmousedown: press, onclick: () => { const id = addHl('y', false, true); if (id) noteSheet(id, true); } }, 'Note'), h('button', { class: 't', 'data-free': '', onpointerdown: press, onmousedown: press, onclick: () => { const r = R.grow || selRange() || held; clearSel(); if (r?.q) understandSheet(r.q, r); } }, 'Explain'), h('button', { class: 't', onpointerdown: press, onmousedown: press, onclick: () => { const q = (R.grow || selRange() || held)?.q; clearSel(); if (q) copy(q); } }, 'Copy'), h('button', { class: 't more', 'aria-label': 'Go on to the next page', onpointerdown: press, onmousedown: press, onclick: () => growSel().catch(() => toast('The next page could not be opened')) }, icon('next')));
let selT; const settle = () => {
  if (R.mode === 'page') return; if (drag?.word || pulling) { selT = setTimeout(settle, 90); return; } // the finger is still choosing
  if (R.id && R.mode === 'book') fitSel(); const r = R.id && R.mode === 'book' ? selRange() : null; if (!r && R.grow) return; if (r) { held = r; if (R.grow) R.grow = null; }
  $('#sel').hidden = !r; if (!r) hideEnds(); if (r) { $('#rd').classList.add('clean'); seat(); defineSel(r); } else if (R.mode === 'book' && dKey) hideDef(); // the meaning goes with its word; a footnote that was tapped stays
};
document.addEventListener('selectionchange', () => { clearTimeout(selT); if (pressed?.off || !hasSel()) pressed = null; else if (pressed && !pressed.word) selRange(); if (!$('#sel').hidden && R.mode === 'book' && hasSel()) $('#sel').classList.add('moving'); selT = setTimeout(settle, 180); });

/* dictionary: hold a word to see its meaning */
const POS = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' }; let dRunW = 0, dKey = '';
function hideDef() { $('#def').hidden = true; dKey = ''; dRunW++; }
function defineSel(r) {
  const w = r.q, sel = getSelection(); if (w.split(/\s+/).length > 4 || w.length > 60 || !/[\p{L}\d]/u.test(w)) return hideDef();
  const s = R.spans.find((x) => x._t && x._pos[0] === r.p && x._pos[1] <= r.o && x._pos[1] + x._t.length > r.o), e = s?.closest('p,div,h1,h2,h3'); if (!e) return;
  const pre = document.createRange(); pre.selectNodeContents(e); const g = sel.getRangeAt(0); try { pre.setEnd(g.startContainer, g.startOffset); } catch { return; } const all = e.textContent, i = pre.toString().length;
  define(w, all, i, g.getBoundingClientRect());
}
// a small popup beside the word, filled from the dictionary files that ship with the app
async function define(word, text, i, at) {
  const k = word + i + text.length; if (k === dKey) return; hideDef(); dKey = k; const run = ++dRunW;
  const [{ lookup, clean }, { term, scale }] = await getDict();
  if (run !== dRunW) return;
  const w = clean(word); if (!w) return;
  const amt = scale(text, i, word.length), fin = term(word.trim()); if (!amt && !fin && !/\p{L}/u.test(word)) return;
  let res = null; try { res = await lookup(word, text.slice(0, i).match(/([\p{L}-]+)\s+$/u)?.[1], text.slice(i + word.length).match(/^\s+([\p{L}-]+)/u)?.[1]); } catch { /* files missing */ } if (run !== dRunW) return;
  const top = [amt && [h('b', {}, amt.said), h('p', {}, '= ' + amt.is)], fin && [h('b', {}, word.trim()), h('p', {}, fin)]].filter(Boolean).flat(); if (top.length) res = fin || !/\p{L}/u.test(word) || amt ? [] : res;
  const co = lookupSetting() && !Lock.on() && !amt && !fin && More.maybeCompany(word), firm = co ? [h('button', { class: 'chip', style: 'margin:8px 0 2px;min-height:40px', onpointerdown: press, onmousedown: press, onclick: () => { clearSel(); hideDef(); More.companySheet(more, co); } }, 'Company: what it does, share price')] : [];
  if (!top.length && res && !res.length && co && /\s/.test(w)) return showPopup(at, h('b', {}, co), ...firm);
  if (!top.length && res && !res.length && /\s/.test(w)) return hideDef(); // a few words together are seldom in a dictionary: nothing to say about them
  const say = top.length ? null : !res ? 'The dictionary could not load.' : !res.length ? 'No meaning found for this word.' : null;
  const means = fin || res?.[0]?.[1]?.[0]?.[1]?.[0], bk = R.id, pg = R.pos?.p, po = R.pos?.o || 0; if (means && bk && !/\s/.test(w)) setTimeout(() => { if (run === dRunW && R.id === bk) More.keepWord(fin ? word.trim() : res[0][0], String(means), More.sentence(text, i, word.length), bk, pg, po); }, 1200); // looked at, not just passed over
  showPopup(at, ...top, ...(say ? [h('b', {}, w), h('p', {}, say), ...firm] : res.slice(0, 2).flatMap(([head, parts]) => [h('b', {}, head), ...parts.slice(0, 2).map(([p, ...ss]) => h('div', {}, h('i', { class: 'dim' }, POS[p]), h('ol', {}, ...ss.slice(0, 2).map(([d]) => h('li', {}, d)))))]).concat(firm)));
}
let pick = null; // text chosen on the original page: { raw, a, b }
async function showPick() {
  svg.querySelectorAll('.pick').forEach((x) => x.remove()); if (!pick) return; const { raw, a, b } = pick, m = { p: raw.n, o: a, p2: raw.n, o2: b };
  const { rects } = await getAnn();
  for (const [x, y, w, ht] of rects(raw, m)) { const e = document.createElementNS(ns, 'rect'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('width', w); e.setAttribute('height', ht); e.setAttribute('class', 'pick'); svg.append(e); }
  held = { ...m, q: pageText(pick) }; $('#sel').hidden = false; $('#rd').classList.add('clean'); seat();
}
const cutWord = (a, b) => a && b && /\p{L}[-‐‑]\s*$/u.test(a.t) && /^\s*\p{Ll}/u.test(b.t) && b.y > a.y && b.y - a.y < 3 * a.size; // a word that a hyphen parts over two lines
function wordOn(raw, r, i) { // the word at this letter of a printed line, with its other half on the line above or below
  const t = r.t; if (!SIGN.test(t[i] || '') && !midWord(t, i)) { let k = 1; while (k <= t.length && !SIGN.test(t[i - k] || '') && !SIGN.test(t[i + k] || '')) k++; if (k > t.length) return null; i = SIGN.test(t[i - k] || '') ? i - k : i + k; }
  const left = (t, u) => { while (u > 0 && inWord(t.slice(0, u), t.slice(u))) u--; return u; }, right = (t, v) => { while (v < t.length && inWord(t.slice(0, v), t.slice(v))) v++; return v; };
  const n = raw.rows.indexOf(r), up = raw.rows[n - 1], dn = raw.rows[n + 1], u = left(t, i), v = right(t, i + 1); let a = r.o + u, b = r.o + v;
  if (!t.slice(0, u).trim() && cutWord(up, r)) a = up.o + left(up.t, up.t.trimEnd().length - 2);
  if (/^[-‐‑]\s*$/.test(t.slice(v)) && cutWord(r, dn)) b = dn.o + right(dn.t, dn.t.search(/\S/) + 1);
  return [a, b];
}
function pageText({ raw, a, b }) { // the chosen words; a word parted by the end of a line is whole again
  let q = ''; raw.rows.forEach((r, n) => { const s = raw.text.slice(Math.max(a, r.o), Math.min(b, r.o + r.t.length)); if (b <= r.o || a >= r.o + r.t.length) return; q += b > r.o + r.t.length && cutWord(r, raw.rows[n + 1]) ? s.trimEnd().slice(0, -1) : s + ' '; }); return q.trim();
}
function pageWord(cx, cy) { // the word of the original page nearest to the finger: where it begins and ends in the text
  const b = stage.getBoundingClientRect(), x = (cx - b.left) / b.width * R.pw, y = (cy - b.top) / b.height * R.ph, { raw } = pick; let r = null, best = 1e9;
  for (const q of raw.rows) { if (!q.t.trim()) continue; const d = Math.max(0, q.y - q.size - y, y - q.y - q.size * .35) * 12 + Math.max(0, q.x0 - x, x - q.x1); if (d < best) { best = d; r = q; } } if (!r) return;
  let i = 0; for (const [k, l, px, w] of r.map) if (x >= px) i = k + letterAt(r.t.slice(k, k + l), (x - px) / (w || 1)); const w = wordOn(raw, r, Math.min(i, r.t.length - 1)); if (w) return w; let u = i, v = i; while (u > 0 && r.t[u - 1] !== ' ') u--; while (v < r.t.length && r.t[v] !== ' ') v++;
  return [r.o + u, r.o + v];
}
function stretch(cx, cy) { // drag after holding: extend to the word under the finger
  if (!pick) return; const w = pageWord(cx, cy); if (!w) return;
  pick.a = Math.min(pick.from, w[0]); pick.b = Math.max(pick.to, w[1]); if (pick.b - pick.a > pick.to - pick.from) hideDef(); showPick();
}
async function defineAt(cx, cy) { // hold a word on the original page
  const raw = await R.x.raw(R.pos.p).catch(() => null), b = stage.getBoundingClientRect(); if (!raw || R.mode !== 'page') return; const x = (cx - b.left) / b.width * R.pw, y = (cy - b.top) / b.height * R.ph;
  const off = (q) => Math.max(0, q.y - q.size - y, y - q.y - q.size * .35) * 1.6 + Math.max(0, q.x0 - x, x - q.x1); let r = null; for (const q of raw.rows) if (/[\p{L}\p{N}]/u.test(q.t) && (!r || off(q) < off(r))) r = q;
  if (!r || off(r) > Math.max(22, r.size * 2)) return !Lock.on() && raw.rows.reduce((n, q) => n + q.t.length, 0) < 300 ? scanSheet() : null; // a picture of a page, perhaps with a stamp on it
  const far = (q) => Math.max(0, q[2] - x, x - q[2] - q[3]), m = r.map.reduce((a, q) => far(q) < far(a) ? q : a);
  const i = Math.max(0, Math.min(r.t.length - 1, m[0] + Math.min(m[1] - 1, letterAt(r.t.slice(m[0], m[0] + m[1]), (x - m[2]) / (m[3] || 1))))); const w = wordOn(raw, r, i); if (!w) return;
  pick = { raw, a: w[0], b: w[1], from: w[0], to: w[1] }; showPick(); const q = pageText(pick); define(q, raw.text.slice(0, w[0]) + q + raw.text.slice(w[1]), w[0], { left: cx - 20, right: cx + 20, top: cy - 16, bottom: cy + 14 });
}
const copy = (t) => { Native.copy(t); toast('Copied'); };
function wrapFootnotes(text, links) {
  const fns = [];
  if (links?.length && R.pdf?.noteFor) {
    for (const lk of links) {
      const target = R.pdf.noteFor(lk.href, lk.base); if (!target) continue;
      const idx = text.indexOf(lk.label); if (idx >= 0) fns.push([idx, idx + lk.label.length, target]);
    }
  }
  if (R.fnMap?.size) {
    for (const m of text.matchAll(/\[(\d{1,3})\]/g)) {
      if (m.index === 0) continue; // definition line itself, not a citation
      const target = R.fnMap.get(m[1]);
      if (target) fns.push([m.index, m.index + m[0].length, target]);
    }
  }
  if (!fns.length) return [text];
  fns.sort((a, b) => a[0] - b[0]);
  const out = []; let at = 0;
  for (const [a, b, target] of fns) {
    if (a < at) continue;
    if (a > at) out.push(text.slice(at, a));
    const el = h('span', { class: 'fn' }, text.slice(a, b)); el.dataset.fn = target; out.push(el); at = b;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}
function paintMarks() {
  if (!R.id || !R.spans || R.mode !== 'book') return; const hl = S.marksOf(R.id, 'hl'); if (R.find) hl.push(R.find); if (R.grow) hl.push({ ...R.grow, id: 'grow', c: 'b' }); if (hasSel()) return;
  for (const s of R.spans) {
    if (!s._t) continue; const a = key(s._pos[0], s._pos[1]), z = a + s._t.length, on = hl.filter((m) => key(m.p, m.o) < z && key(m.p2, m.o2) > a), hasFn = !!(s._links?.length || (R.fnMap?.size && /\[\d{1,3}\]/.test(s._t))), sig = on.map((m) => [m.id, m.c, !!m.u, !!m.n, m.o, m.p2, m.o2].join(':')).join() + (hasFn ? ':fn' : '');
    if ((s._sig || '') === sig) continue; s._sig = sig;
    if (!on.length) { if (hasFn) s.replaceChildren(...wrapFootnotes(s._t, s._links)); else s.textContent = s._t; continue; }
    const cuts = [...new Set([0, s._t.length, ...on.flatMap((m) => [key(m.p, m.o) - a, key(m.p2, m.o2) - a])])].filter((x) => x >= 0 && x <= s._t.length).sort((x, y) => x - y), out = [];
    for (let i = 0; i + 1 < cuts.length; i++) { const t = s._t.slice(cuts[i], cuts[i + 1]), here = on.filter((q) => key(q.p, q.o) <= a + cuts[i] && key(q.p2, q.o2) >= a + cuts[i + 1]), two = [here.findLast((q) => q.u), here.findLast((q) => !q.u && q.id !== 'find' && q.id !== 'grow'), here.find((q) => q.id === 'find' || q.id === 'grow')].filter(Boolean); let k = hasFn ? wrapFootnotes(t, s._links) : [t]; for (const m of two) { const e = h('mark', { class: (m.c || 'y') + (m.u ? ' u' : '') + (m.n ? ' n' : '') + (m.id === 'find' || m.id === 'grow' ? ' ' + m.id : '') }, ...k); if (m.id !== 'find' && m.id !== 'grow') e.dataset.id = m.id; k = [e]; } out.push(...k); }
    s.replaceChildren(...out);
  }
  if (lensMod?.isLensOn()) lensMod.applyLens(flow);
}
function citeText(m) {
  const b = S.books.get(m.book), where = `${b?.title || 'Book'}, p. ${m.p}${b?.web ? ` (${b.web})` : ''}`;
  return m.q ? `“${m.q}” — ${where}` : m.n ? `${m.n} — ${where}` : where;
}
let noteKeep = null; // a note being written, kept when the app is left: Android may close it there
function noteSheet(id, fresh, other) { // other: a second mark on the same words
  const m = S.marks.get(id); if (!m) return; const ta = h('textarea', { value: m.n || '', placeholder: 'Write a note', 'aria-label': 'Note' }); let c = m.c, gone = false;
  const q = m.q ? h('div', { class: 'it ' + m.c, style: 'border:0' }, h('q', {}, m.q)) : null;
  sheet(m.t === 'note' ? `Note on page ${m.p}` : m.u ? 'Underline' : 'Highlight', q, ta, h('div', { class: 'row', style: 'margin-top:12px;flex-wrap:wrap' }, ...(m.t === 'hl' ? Object.entries(COL).map(([k]) => h('button', { class: 'dot ' + k + (k === c ? ' on' : ''), 'aria-label': colName(k), onclick: (e) => { c = k; [...e.target.parentNode.querySelectorAll('.dot')].forEach((d) => d.classList.toggle('on', d === e.target)); q.className = 'it ' + k; } })) : []), h('span', { class: 'grow' }), other && S.marks.get(other) ? h('button', { class: 'chip', onclick: () => { closeSheet(); noteSheet(other, false, id); } }, S.marks.get(other).u ? 'Underline' : 'Highlight') : null, h('button', { class: 'chip', onclick: () => copy(citeText({ ...m, n: ta.value.trim() })) }, 'Cite'), h('button', { class: 'chip', onclick: () => { gone = true; closeSheet(); } }, 'Delete'), h('button', { class: 'btn', onclick: closeSheet }, 'Done')));
  noteKeep = () => { const now = S.marks.get(id), n = ta.value.trim(); if (now && n && n !== now.n) S.save('marks', id, { ...now, n, c }); };
  onClose = () => { noteKeep = null; const now = S.marks.get(id); const n = ta.value.trim(); if (gone || (m.t === 'note' && !n)) S.remove('marks', id); else if (now && (n !== (now.n || '') || c !== now.c)) S.save('marks', id, { ...now, n, c }); paintMarks(); splMod?.refreshSplit(); if (R.mode === 'page') drawInk(); };
  if (fresh) ta.focus();
}

/* scanned pages: find the words in the picture, on the device itself */
async function loadScans(id, x) { if (x.epub) return; const m = await S.getFile('ocr:' + id); if (m) for (const [n, rows] of Object.entries(m)) x.setScan(+n, rows); }
let scanning = null;
async function scanPages(from, to) {
  const id = R.id, x = R.x, pdf = R.pdf, job = scanning = {}, O = await import('./ocr.js'), all = await S.getFile('ocr:' + id) || {}; let n = 0, tried = 0;
  Native.awake(true); try {
    for (let p = from; p <= to; p++) {
      if (scanning !== job || R.id !== id) break; if (all[p] || (await x.raw(p)).text.length > (to > from ? 40 : 300)) continue; toast(to > from ? `Reading page ${p} of ${to}…` : 'Reading this page…');
      const rows = await O.scan(await pdf.getPage(p)); if (R.id !== id) break; tried++; if (rows.length) { all[p] = rows; x.setScan(p, rows); R.readySec?.clear(); n++; } if (n % 5 === 4) await S.putFile('ocr:' + id, all);
    }
  } catch (e) { console.warn(e); if (R.id === id) toast('The words on this page could not be read'); tried = -1; }
  await S.putFile('ocr:' + id, all); if (n) S.dropFile('text:' + id); if (scanning === job) { scanning = null; O.stop(); if (!R.speak && !podInst?.isActive() && !importing) Native.awake(false); }
  if (R.id === id && tried >= 0) { toast(n ? 'Done. You can now search, highlight and look up words here.' : tried ? 'No words found' : 'Nothing left to read here'); R.k = -1; if (R.mode === 'book') await go(R.pos.p, R.pos.o); else drawInk(); }
}
function scanSheet() {
  sheet('This page is a picture', h('p', {}, 'Nightstand can read the words on it, so you can search, highlight and look them up. It happens on this device and works for English print.'), h('button', { class: 'btn', style: 'width:100%', onclick: () => { closeSheet(); scanPages(R.pos.p, R.pos.p); } }, 'Read this page'), h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => { closeSheet(); scanPages(1, R.N); } }, `Read the whole book (a few seconds a page)`));
}

/* listening: one sentence at a time, marked on the page as it is said */
let rate = 1; try { rate = +localStorage.getItem('ns-rate') || 1; } catch { /* default */ }
function sentences() { // of the pages laid out now
  const out = []; let el = null, t = '', at = [];
  const flush = () => { for (const m of t.matchAll(/[^.!?…]+(?:[.!?…]+(?!\s)[^.!?…]*)*[.!?…]*["”’')\]]*\s*/g)) { let i = m.index; const end = i + m[0].length; while (i < end) { let j = Math.min(end, i + 350); if (j < end) j = Math.max(i + 1, t.lastIndexOf(' ', j)); if (/[\p{L}\p{N}]/u.test(t.slice(i, j))) { const a = at.findLast((s) => s[0] <= i), z = at.findLast((s) => s[0] < j); out.push({ t: t.slice(i, j).trim(), p: a[1], o: a[2] + i - a[0], p2: z[1], o2: z[2] + Math.min(z[3], j - z[0]) }); } i = j; } } t = ''; at = []; };
  for (const s of R.spans) { if (!s._t || s._over) continue; if (s.parentNode !== el) { flush(); el = s.parentNode; } at.push([t.length, s._pos[0], s._pos[1], s._t.length]); t += s._t; } flush(); return out;
}
async function listen() {
  podInst?.stop();
  if (R.speak) return stopListen(); if (R.mode !== 'book') await setMode('book'); if (!R.id) return; $('#rd').classList.add('clean'); const me = R.speak = { n: 0 }; setNap(); Native.awake(true); chrome();
  let l = sentences(), i = l.findIndex((s) => key(s.p2, s.o2) > key(R.pos.p, R.pos.o) + 1); if (i < 0) i = l.length;
  while (R.speak === me) {
    if (i >= l.length) { if (R.k + 1 >= R.x.count) break; try { await loadSec(R.k + 1, 'start'); } catch { break; } if (R.speak !== me) return; l = sentences(); i = 0; continue; }
    const s = l[i]; if ((me.until && Date.now() > me.until) || (me.end && s.p >= me.end)) { savePos(true); nap = 0; stopListen(); return; }
    R.find = { id: 'find', c: 'b', p: s.p, o: s.o, p2: s.p2, o2: s.o2 }; const a = key(s.p, s.o); if (a >= nextKey() || a < key(R.pos.p, R.pos.o) - 400) { R.pos = { p: s.p, o: s.o }; place(); savePos(); } paintMarks();
    const id = 's' + ++me.n + Date.now(), ok = await new Promise((done) => { me.done = done; window.__spoke = (x, good) => { if (x === id) done(good); }; Native.speak(id, s.t, rate); });
    if (R.speak !== me) return; if (ok === null) continue; if (!ok) { stopListen(); return toast('No reading voice is ready on this device. Check Text-to-speech in its settings.'); } i++;
  }
  if (R.speak === me) stopListen();
}
function stopListen() { const s = R.speak; if (!s) return; if (s.pod) { podInst?.stop(); return; } R.speak = null; R.find = null; Native.hush(); if (!scanning && !importing && !podInst?.isActive()) Native.awake(false); s.done?.(true); if (R.id && R.x) { paintMarks(); chrome(); } }
let nap = 0; // stop reading aloud after some minutes, or at the end of the chapter
function napNext() { nap = { 0: 15, 15: 30, 30: chapter() ? 'ch' : 0, ch: 0 }[nap] ?? 0; setNap(); podInst?.setNap?.(nap); chrome(); }
function setNap() { if (R.speak) { R.speak.until = nap > 0 ? Date.now() + nap * 6e4 : 0; R.speak.end = nap === 'ch' ? chapter()?.end || 0 : 0; } }
function voiceSpeed() { rate = { 1: 1.25, 1.25: 1.5, 1.5: 2, 2: .8, .8: 1 }[rate] || 1; mem('ns-rate', rate); R.speak?.done?.(null); chrome(); }

/* notes from every book */
function colorNamesSheet(backTo) {
  const cur = colMap(), inputs = Object.fromEntries(Object.entries(COL).map(([k, l]) => [k, h('input', { value: cur[k] || '', placeholder: l, 'aria-label': `${l} name`, maxLength: 30 })]));
  sheet('Highlight colour names', h('p', { class: 'dim' }, 'Optional names for your four highlight colours, synced across your devices.'),
    ...Object.entries(COL).flatMap(([k, l]) => [h('div', { class: 'lab' }, l), inputs[k]]),
    h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: async () => { const map = {}; for (const k of Object.keys(COL)) { const v = inputs[k].value.trim(); if (v) map[k] = v; } await setColMap(map); closeSheet(); backTo?.(); } }, 'Save'));
}
// what the helpers in more.js need from here
const more = { S, R, File, h, sheet: (...a) => sheet(...a), closeSheet: () => closeSheet(), toast: (t) => toast(t), library: (x) => library(x), syncSoon: () => syncSoon(), openFile: (f, q) => openFile(f, q), goTo: (id, p, o = 0) => { if (R.id === id) { $('#rd').classList.add('clean'); jump(p, o); } else { window.__learn?.close(); openBook(id, { p, o }); } }, goLesson: async (l) => { if (R.id) closeBook(); await openCourse(); __learn.openLesson(l); } };
function notesSheet(q = '', tint = '', showAll = false) {
  const all = [...S.marks].filter(([, m]) => (m.t === 'hl' || m.t === 'note') && S.books.has(m.book) && (m.q || m.n) && (!tint || m.c === tint)), out = h('div'), box = h('input', { type: 'search', placeholder: 'Search every note and highlight', value: q, 'aria-label': 'Search every note and highlight', style: 'margin-top:12px', oninput: () => draw() });
  const item = ([, m]) => h('button', { class: 'it ' + (m.c || ''), onclick: () => { closeSheet(); openBook(m.book, m); } }, m.q ? h('q', {}, m.q.length > 240 ? m.q.slice(0, 240) + '…' : m.q) : null, m.n ? h('em', {}, m.n) : null, h('small', {}, `${S.books.get(m.book).title}, page ${m.p}`));
  const lim = showAll ? 300 : 40;
  const draw = () => { const t = box.value.trim().toLowerCase(), l = all.filter(([, m]) => `${m.q || ''} ${m.n || ''} ${S.books.get(m.book).title}`.toLowerCase().includes(t)).sort((x, y) => (y[1].at || 0) - (x[1].at || 0)); out.replaceChildren(...(!t && all.length > 2 ? [h('div', { class: 'lab' }, 'One to remember today'), item(all.slice().sort((x, y) => (x[0] < y[0] ? -1 : 1))[[...day()].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % all.length]), h('div', { class: 'lab' }, 'Newest first')] : []), ...l.slice(0, lim).map(item), ...(l.length > lim && !showAll ? [h('button', { class: 'chip', style: 'margin-top:12px', onclick: () => notesSheet(box.value, tint, true) }, `Show more of ${l.length}`)] : [])); const ls = tint ? [] : More.live('lesson').filter(([, v]) => (v.q + ' ' + v.t).toLowerCase().includes(t)).sort((x, y) => y[1].at - x[1].at).slice(0, lim); if (ls.length) out.append(h('div', { class: 'lab' }, 'From the course'), ...ls.map(([, v]) => h('button', { class: 'it ' + v.c, onclick: () => { closeSheet(); more.goLesson(v.l); } }, h('q', {}, v.q.slice(0, 240)), h('small', {}, v.t || 'Lesson')))); if (!l.length && !ls.length) out.append(h('p', { class: 'dim' }, all.length ? 'Nothing found.' : 'Your highlights and notes from every book will be listed here.')); };
  sheet('Notes', h('div', { class: 'wrap', style: 'margin-top:12px' }, h('button', { class: 'chip', onclick: () => openRecall() }, 'Recall review'), h('button', { class: 'chip', onclick: () => openConcepts() }, 'By concept'), h('button', { class: 'chip', onclick: () => More.ideaSheet(more) }, 'One idea, all books'), h('button', { class: 'chip', onclick: () => More.wordSheet(more) }, 'Words you looked up')), all.length ? box : null, all.length || tint ? h('div', { class: 'row', style: 'flex-wrap:wrap' }, dots(tint, (c) => notesSheet(box.value, c)), h('span', { class: 'grow' }), h('button', { class: 'chip', style: 'margin-top:12px', onclick: () => reviewSheet(all.map(([id, m]) => ({ id, ...m }))) }, 'Review')) : null, out, h('div', { class: 'wrap', style: 'margin-top:14px' }, all.length ? h('button', { class: 'chip', onclick: () => Native.share('Nightstand notes', [...new Set(all.map(([, m]) => m.book))].map(notesText).join('\n\n')) }, 'Export all notes') : null, h('button', { class: 'chip', onclick: () => colorNamesSheet(() => notesSheet(box.value, tint)) }, 'Name colours'))); draw();
}

/* colours as a filter, and one highlight at a time for revision (nothing is stored) */
let tab2 = '';
const dots = (on, f) => h('div', { class: 'row', style: 'gap:4px;margin-top:12px;flex-wrap:wrap' }, ...Object.entries(COL).map(([c]) => h('button', { class: `dot ${c}${on === c ? ' on' : ''}`, 'aria-label': `Only ${colName(c).toLowerCase()}`, 'aria-pressed': String(on === c), onclick: () => f(on === c ? '' : c) })), on ? h('span', { class: 'dim' }, `Only ${colName(on)}`) : null);
function reviewSheet(list, i = 0) {
  const l = i ? list : list.filter((m) => m.q || m.n).map((m) => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), m = l[i]; if (!m) return sheet('Review', h('p', {}, l.length ? `That was all ${l.length}.` : 'Nothing to review yet.'), h('button', { class: 'btn', style: 'width:100%', onclick: closeSheet }, 'Done'));
  const b = S.books.get(m.book), note = h('p', { style: 'white-space:pre-wrap', hidden: !!m.q }, m.n || ''), see = m.q && m.n ? h('button', { class: 'btn q', style: 'width:100%', onclick: () => { note.hidden = false; see.hidden = true; } }, 'Show my note') : null;
  sheet(`Review, ${i + 1} of ${l.length}`, m.q ? h('div', { class: 'it ' + (m.c || ''), style: 'border:0' }, h('q', {}, m.q)) : null, note, see, h('p', { class: 'dim' }, `${b?.title || ''}, page ${m.p}`), h('div', { class: 'row' }, h('button', { class: 'btn q grow', onclick: () => { closeSheet(); if (R.id === m.book) { $('#rd').classList.add('clean'); jump(m.p, m.o); } else openBook(m.book, m); } }, 'Open page'), h('button', { class: 'btn grow', onclick: () => reviewSheet(l, i + 1) }, 'Next')));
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
    const pin = box('ns-pins') === R.pos.p, tint = tab2; extra = h('div', {}, l.some((m) => m.c) ? dots(tint, (c) => { tab2 = c; listSheet('notes'); }) : null, h('div', { class: 'wrap', style: 'margin-top:12px' }, h('button', { class: 'chip', onclick: () => { box('ns-pins', pin ? null : R.pos.p); R.from = null; pinned(); closeSheet(); } }, pin ? 'Unpin this page' : `Pin page ${R.pos.p}`), l.length ? h('button', { class: 'chip', onclick: () => reviewSheet(l.filter((m) => !tab2 || m.c === tab2)) }, 'Review') : null, h('button', { class: 'chip', onclick: () => { const id = S.id(); S.marks.set(id, { t: 'note', book: R.id, p: R.pos.p, o: R.pos.o, n: '', at: Date.now() }); noteSheet(id, true); } }, `Add note to page ${R.pos.p}`), l.length ? h('button', { class: 'chip', onclick: () => exportNotes() }, 'Export notes') : null, l.length ? h('button', { class: 'chip', onclick: () => More.notesPdf(more, R.id, colMap()) }, 'Notes as a PDF') : null, h('button', { class: 'chip', onclick: () => More.summarySheet(more) }, 'Sum up this chapter'), h('button', { class: 'chip', onclick: () => openRecap() }, 'Where was I? Recap'), h('button', { class: 'chip', onclick: () => openTableAi() }, 'Explain table / chart'), h('button', { class: 'chip', onclick: () => openBookMap(R.id) }, 'Book in 5 minutes'), h('button', { class: 'chip', onclick: () => openXray() }, 'Finance X-Ray'), h('button', { class: 'chip', onclick: () => colorNamesSheet(() => listSheet('notes')) }, 'Name colours')));
    body = l.length ? l.filter((m) => !tab2 || m.c === tab2).map((m) => h('div', { class: 'it ' + (m.c || '') }, h('button', { style: 'width:100%;text-align:left', onclick: m.t === 'ink' ? async () => { closeSheet(); R.pos = { p: m.p, o: 0 }; await setMode('page'); } : at(m.p, m.o) }, m.q ? h('q', {}, m.q.length > 260 ? m.q.slice(0, 260) + '…' : m.q) : null, m.n ? h('em', {}, m.n) : null, m.t === 'ink' ? 'Drawing' : null, h('small', {}, ' Page ' + m.p)), m.t !== 'ink' ? h('div', { class: 'row', style: 'gap:16px' }, h('button', { class: 'dim', style: 'min-height:44px;text-decoration:underline', onclick: () => noteSheet(m.id, true) }, 'Edit'), h('button', { class: 'dim', style: 'min-height:44px;text-decoration:underline', onclick: () => copy(citeText(m)) }, 'Cite')) : null)) : none('Press and hold a word in Book view, then pick a colour or tap Note.');
  }
  sheet('In this book', seg, extra, ...body);
}
function notesText(id) {
  const b = S.books.get(id), cm = colMap(), l = S.marksOf(id).filter((m) => m.t === 'hl' || m.t === 'note');
  return `# Notes from ${b.title}\n\n` + l.map((m) => (m.c && cm[m.c] ? `[${cm[m.c]}]\n` : '') + (m.q ? `> ${m.q}\n\n` : '') + (m.n ? m.n + '\n\n' : '') + `Page ${m.p}\n`).join('\n---\n\n');
}
async function exportNotes() {
  const b = S.books.get(R.id), md = notesText(R.id);
  sheet('Your notes', h('textarea', { value: md, readOnly: true, style: 'height:46vh;margin-top:12px', 'aria-label': 'Notes text' }), h('button', { class: 'btn', style: 'width:100%;margin-top:12px', onclick: () => copy(md) }, 'Copy all'), h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => Native.share(b.title, md) }, 'Share'));
}
let fRun = 0;
// for searching: lower case, with words that were split over two lines ("work- ing") put back together; at[i] is the place in the page text
function plain(t) { let s = ''; const at = [], L = /\p{L}/u; for (let i = 0; i < t.length; i++) { if (t[i] === '-' && L.test(t[i - 1] || '')) { const j = t[i + 1] === ' ' ? i + 2 : i + 1; if (L.test(t[j] || '')) { i = j - 1; continue; } } const c = t[i].toLowerCase(); s += c.length === 1 ? c : t[i]; at.push(i); } at.push(t.length); return { s, at }; }
function findSheet() {
  const i = h('input', { type: 'search', placeholder: 'Word or phrase', enterKeyHint: 'search', 'aria-label': 'Search this book' }), st = h('p', { class: 'dim', role: 'status' }), out = h('div');
  i.onkeydown = async (e) => {
    if (e.key !== 'Enter') return; i.blur(); const q = plain(i.value.trim().replace(/\s+/g, ' ')).s, run = ++fRun; out.replaceChildren(); if (q.length < 2) return; let n = 0, blank = 0;
    const STEP = 8, tight = (s) => s.replace(/[\s\-\u00ad\u2010\u2011]+/g, ''), words = q.split(/\s+/).map(tight).filter(Boolean);
    for (let p0 = 1; p0 <= R.N && n < 200; p0 += STEP) {
      st.textContent = `${n} found, searching page ${p0} of ${R.N}`;
      const ps = []; for (let p = p0; p < p0 + STEP && p <= R.N; p++) ps.push(p);
      // Fast plain text scan in batches of 8; only build full raw() offsets for pages that match
      const texts = await Promise.all(ps.map((p) => (R.x.textOf ? R.x.textOf(p) : R.x.raw(p).then((r) => r.text)).catch(() => '')));
      if (run !== fRun || !R.x) return;
      for (let j = 0; j < ps.length && n < 200; j++) {
        const p = ps[j], fast = texts[j]; if (!fast.trim()) { blank++; continue; }
        if (!words.every((w) => tight(plain(fast).s).includes(w))) continue; // spaces and hyphens left out: a word may be cut in two by a line or by the PDF itself
        const t = (await R.x.raw(p).catch(() => ({ text: fast }))).text, { s: lo, at: ix } = plain(t);
        if (run !== fRun || !R.x) return;
        for (let k = lo.indexOf(q); k >= 0 && n < 200; k = lo.indexOf(q, k + q.length)) { n++; const at = ix[k], to = ix[k + q.length - 1] + 1, a = Math.max(0, at - 50); out.append(h('button', { class: 'it', onclick: () => { closeSheet(); $('#rd').classList.add('clean'); R.find = { id: 'find', p, o: at, p2: p, o2: to, c: 'b' }; jump(p, at).then(paintMarks); } }, h('span', {}, (a ? '…' : '') + t.slice(a, at), h('b', {}, t.slice(at, to)), t.slice(to, to + 70) + '…'), h('br'), h('small', {}, 'Page ' + p))); }
      }
    }
    st.textContent = n >= 200 ? 'First 200 results' : n ? `${n} found` : 'Nothing found.'; if (blank && R.pdf && !R.x.epub) out.prepend(h('p', { class: 'dim' }, `${blank} ${blank === 1 ? 'page is a picture' : 'pages are pictures'}, which cannot be searched yet.`), h('button', { class: 'chip', onclick: () => { closeSheet(); scanPages(1, R.N); } }, 'Read the words on them'));
  };
  sheet('Search', h('div', { style: 'height:12px' }), i, st, out); onClose = () => { fRun++; }; i.focus();
}

/* original page view: exact layout, zoom, pen, next-page prefetch */
// How much memory a book may take, by what the device has: a 4 GB tablet shares it with Android itself, so it keeps fewer pages ready and smaller pictures when zoomed far in.
const GB = +Cloud.deviceInfo().ram || 6, SMALL = GB < 4.6, PIXELS = SMALL ? 8e6 : 12e6; let turned = 0;
const sharp = (w, dpr, v) => Math.min(w * dpr / v.width, Math.sqrt(PIXELS / (v.width * v.height)));
function lean(all) { // lets go of what can be made again: fonts and pictures of pages gone by, the page made ready ahead
  if (!R.pdf || R.x?.epub || (!all && Date.now() < turningUntil)) return; R.x.trim(R.pos.p, all ? 1 : SMALL ? 5 : 10); if (all) { R.readySec?.clear(); dropKept(); } if (!scanning) Promise.resolve().then(() => R.pdf?.cleanup()).catch(() => { /* a page is being drawn: next time */ });
}
window.__trim = () => { lean(true); _disc?.then((D) => D.trimCovers()).catch(() => {}); };
// The pages beside the one on screen, already drawn: turning on or back then needs no drawing
const dropKept = (but = () => false) => { R.kept = (R.kept || []).filter((k) => but(k) || (k.c.width = k.c.height = 0)); };
const orig = $('#orig'), stage = $('#stage'), cv = stage.querySelector('canvas'), svg = stage.querySelector('svg'); let rTask = null, pgRun = 0, preT = 0;
async function showPage() {
  clearTimeout(preT);
  const run = ++pgRun, n = R.pos.p; if (R.shown !== n) clearSel(); hideDef(); const fresh = R.shown !== n; if (fresh) { R.z = 1; orig.scrollTo(0, 0); } R.shown = n; status(); savePos(); plainSoon();
  try {
    const pg = await R.pdf.getPage(n); if (run !== pgRun) return; const v1 = pg.getViewport({ scale: 1 }); R.pw = v1.width; R.ph = v1.height; const lk = await locked(n); if (run !== pgRun) return; if (lk && fresh) R.z = lk.z; size(); if (fresh) { orig.scrollTop = 0; orig.scrollLeft = lk ? lk.x * stage.clientWidth : 0; }
    const w = stage.clientWidth, dpr = Math.min(2.75, devicePixelRatio || 1);
    const have = R.kept.find((k) => k.p === n && k.w === w && k.dpr === dpr); let c = have?.c;
    if (have) R.kept = R.kept.filter((k) => k !== have);
    else {
      const sc = sharp(w, dpr, v1), v = pg.getViewport({ scale: sc }); c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
      rTask?.cancel(); rTask = pg.render({ canvasContext: c.getContext('2d'), viewport: v }); await rTask.promise; if (run !== pgRun) { c.width = c.height = 0; return; }
    }
    if (R.on && Math.abs(R.on.p - n) === 1 && R.on.w === w && R.on.dpr === dpr && R.z <= 1.5 && cv.width) { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; o.getContext('2d').drawImage(cv, 0, 0); dropKept((k) => k.p !== R.on.p); R.kept.push({ ...R.on, c: o }); }
    dropKept((k) => Math.abs(k.p - n) === 1 && k.w === w && k.dpr === dpr);
    cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); c.width = c.height = 0; R.on = { p: n, w, dpr }; // free offscreen bitmap
    svg.setAttribute('viewBox', `0 0 ${R.pw} ${R.ph}`); wait(''); drawInk();
    // prepare the next page ahead so turning feels instant
    const ahead = async () => {
      if (run !== pgRun || R.mode !== 'page' || !R.pdf) return;
      if (Tmod?.isTurning() || tp || document.querySelector('.book-morph')) { preT = setTimeout(ahead, 80); return; } // every frame belongs to the page that is moving
      try {
        const np = await R.pdf.getPage(n + 1); if (run !== pgRun) return;
        const nv1 = np.getViewport({ scale: 1 }), sc = sharp(w, dpr, nv1), nv = np.getViewport({ scale: sc }), nc = document.createElement('canvas');
        nc.width = nv.width; nc.height = nv.height;
        await np.render({ canvasContext: nc.getContext('2d'), viewport: nv }).promise;
        if (run !== pgRun) { nc.width = nc.height = 0; return; }
        dropKept((k) => k.p !== n + 1); R.kept.push({ p: n + 1, w, dpr, c: nc });
      } catch { /* fine */ }
    };
    if (n + 1 <= R.N && R.z <= 1.5 && !R.kept.some((k) => k.p === n + 1)) preT = setTimeout(ahead, 120);
  } catch (e) { if (e?.name !== 'RenderingCancelledException') { wait(''); toast('This page could not be drawn'); } }
}
function size() { const fit = Math.min(orig.clientWidth, orig.clientWidth > 700 && orig.clientHeight > 560 ? orig.clientHeight * R.pw / R.ph : 1e9), w = Math.floor(fit * R.z); stage.style.width = w + 'px'; stage.style.height = Math.floor(w * R.ph / R.pw) + 'px'; }
// zoom that stays from page to page: what you pinched to, or the text without its white margins
function keepZoom() { if (box('ns-zoom')) { box('ns-zoom', null); R.z = 1; } else { const r = stage.getBoundingClientRect(), o = orig.getBoundingClientRect(); box('ns-zoom', R.z > 1.05 ? { z: R.z, x: (o.left - r.left) / r.width } : { text: 1 }); } R.shown = 0; chrome(); showPage(); }
async function locked(n) { const l = box('ns-zoom'); orig.classList.toggle('lock', !!l); if (!l) return null; if (!l.text) return l; const raw = await R.x.raw(n).catch(() => null), rs = raw?.rows.filter((r) => r.t.length > 3) || []; if (!rs.length) return { z: 1, x: 0 }; const x0 = Math.max(0, Math.min(...rs.map((r) => r.x0)) - 8), x1 = Math.min(raw.W, Math.max(...rs.map((r) => r.x1)) + 8); return { z: Math.max(1, Math.min(3, raw.W / (x1 - x0))), x: x0 / raw.W }; }
const flat = () => R.z < 1.05 || orig.classList.contains('lock');
const ns = 'http://www.w3.org/2000/svg', INK = { ink: 'var(--ink)', red: '#d1382c', blue: '#2f78c4', yellow: '#f0c419', green: '#58a83c' };
const inkId = () => `ink-${R.id}-${R.pos.p}`;
function pathEl(s) { const p = document.createElementNS(ns, 'path'); let d = ''; for (let i = 0; i < s.d.length; i += 2) d += (i ? 'L' : 'M') + s.d[i] / 10 + ' ' + s.d[i + 1] / 10; if (s.d.length === 2) d += 'l.1 0'; p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', INK[s.c] || INK.ink); p.setAttribute('stroke-width', s.w); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); if (s.t === 'mk') p.setAttribute('opacity', .38); return p; }
// Kindle and E-ink looks have no colour: a thin line of its own kind under each grey (hidden in the other looks)
function underGrey(c, x, y, w) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', `M${x} ${y}h${w}` + (c === 'r' ? `m0 -2h${-w}` : '')); p.setAttribute('class', 'hln'); p.style.cssText = 'fill:none;stroke:#222;stroke-width:1px;vector-effect:non-scaling-stroke;pointer-events:none;stroke-dasharray:' + ({ g: '6 3', b: '1.5 2.5' }[c] || 'none'); return p; }
async function drawInk() {
  if (!R.x || R.stroke) return; const n = R.pos.p, raw = await R.x.raw(n).catch(() => null); if (!R.x || n !== R.pos.p || R.stroke) return; const under = tp?.el !== svg && svg.contains(tp?.el || null) ? tp.el : null; for (const c of [...svg.childNodes]) if (c !== under) c.remove(); if (under) under.style.display = 'none'; // a finger still lies on this mark: taken out, it would take the end of the swipe with it
  const hls = raw ? S.marksOf(R.id, 'hl').filter((m) => m.p <= n && m.p2 >= n) : [];
  if (hls.length) {
    const { rects } = await getAnn();
    for (const m of hls) for (const [x0, y0, w, ht] of rects(raw, m)) { const b = document.createElementNS(ns, 'rect'); b.setAttribute('x', x0); b.setAttribute('y', m.u ? y0 + ht * .86 : y0); b.setAttribute('width', w); b.setAttribute('height', m.u ? Math.max(2.5 * R.pw / stage.clientWidth, ht * .13) : ht); b.setAttribute('class', m.c); const big = document.createElementNS(ns, 'rect'); for (const [k, v] of [['x', x0], ['y', y0 - 3], ['width', w], ['height', ht + 6], ['fill', 'transparent']]) big.setAttribute(k, v); big.dataset.id = m.id; svg.append(big); b.style.pointerEvents = 'none'; b.style.fill = m.u ? 'var(--l)' : 'var(--hp,var(--h))'; b.style.mixBlendMode = 'var(--mb)'; svg.append(b); if (!m.u) svg.append(underGrey(m.c, x0, y0 + ht, w)); }
  }
  for (const s of S.marks.get(inkId())?.s || []) svg.append(pathEl(s));
}
function setTool(t) {
  R.tool = t; R.color ||= 'red'; svg.classList.toggle('draw', !!t && !spen); if (t) R.last = t; $('#pens').hidden = !t; if (!t) return;
  const tb = (k, l) => ib(k, l, () => setTool(k), t === k ? 'on' : '');
  $('#pens').replaceChildren(tb('pen', 'Pen'), tb('marker', 'Highlighter'), tb('erase', 'Eraser'), ...['ink', 'red', 'blue', 'yellow'].map((c) => h('button', { class: 'dot' + (R.color === c ? ' on' : ''), style: `--h:${INK[c]}`, 'aria-label': c + ' colour', onclick: () => { R.color = c; setTool(R.tool === 'erase' ? 'pen' : R.tool); } })), ib('undo', 'Undo', () => { const u = R.undo.pop(); if (u) { const m = S.marks.get(u.id) || { t: 'ink', book: R.id, p: u.p }; S.save('marks', u.id, { ...m, s: u.s }); drawInk(); } }), ib('x', 'Stop drawing', () => setTool(null)));
}
const pt = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * R.pw, (e.clientY - r.top) / r.height * R.ph]; };
function saveInk(s) { const id = inkId(), m = S.marks.get(id) || { t: 'ink', book: R.id, p: R.pos.p }; if (JSON.stringify(s).length > 220000) { toast('This page is full of ink. Erase some to add more.'); return false; } R.undo.push({ id, p: R.pos.p, s: m.s || [] }); if (R.undo.length > 40) R.undo.shift(); S.save('marks', id, { ...m, s }); return true; }
const erase = (e) => { const [x, y] = pt(e), old = S.marks.get(inkId())?.s || [], s = old.filter((q) => { for (let i = 0; i < q.d.length; i += 2) if (Math.hypot(q.d[i] / 10 - x, q.d[i + 1] / 10 - y) < 8 + q.w / 2) return false; return true; }); if (s.length < old.length) { saveInk(s); R.stroke = null; drawInk(); } };
// the S Pen writes at once, without choosing a tool, and its button rubs out. From then on fingers only turn, scroll and zoom, so a resting hand leaves no marks
let spen = false; try { spen = localStorage.getItem('ns-spen') === '1'; } catch { /* first time */ }
const byHand = (e) => spen && e.pointerType === 'touch', drawing = () => R.tool && !spen;
svg.addEventListener('touchstart', (e) => { if (R.penOn) e.preventDefault(); }, { passive: false }); // the page stays still under the pen
svg.addEventListener('pointerdown', (e) => {
  if (Lock.on()) return; // a pen may look a word up, not draw
  if (e.pointerType === 'pen') { R.penOn = true; pinch = null; if (!spen) { spen = true; mem('ns-spen', '1'); if (R.tool) setTool(R.tool); } if (!R.tool && !(e.buttons & 34)) { R.pen0 = e; return; } }
  if (!e.isPrimary || pinch || byHand(e) || (!R.tool && e.pointerType !== 'pen')) return; begin(e); });
function begin(e) { try { svg.setPointerCapture(e.pointerId); } catch { /* fine */ } if (R.tool === 'erase' || (e.pointerType === 'pen' && e.buttons & 34)) { R.er = true; return erase(e); } const [x, y] = pt(e); R.stroke = { t: R.tool === 'marker' ? 'mk' : 'pen', c: R.color, w: R.tool === 'marker' ? 13 : 1.8, d: [Math.round(x * 10), Math.round(y * 10)] }; svg.append(R.sEl = pathEl(R.stroke)); }
svg.addEventListener('pointermove', (e) => { if (byHand(e)) return; if (R.pen0 && Math.hypot(e.clientX - R.pen0.clientX, e.clientY - R.pen0.clientY) > 4 && !hold) { const at = R.pen0; R.pen0 = tp = null; $('#rd').classList.add('clean'); hideDef(); setTool(R.last === 'marker' ? 'marker' : 'pen'); begin(at); } if (R.er) return erase(e); if (!R.stroke) return; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [x, y] = pt(c), d = R.stroke.d; if (Math.hypot(x - d[d.length - 2] / 10, y - d[d.length - 1] / 10) > .8) d.push(Math.round(x * 10), Math.round(y * 10)); } const n = pathEl(R.stroke); R.sEl.replaceWith(n); R.sEl = n; });
const endS = (e) => { if (byHand(e)) return; R.er = false; R.pen0 = null; if (e.pointerType === 'pen') R.penOn = false; const s = R.stroke; if (!s) return; R.stroke = null; if (!saveInk([...(S.marks.get(inkId())?.s || []), s])) drawInk(); };
svg.addEventListener('pointerup', endS); svg.addEventListener('pointercancel', endS);
/* pinch, swipe and tap on the original page */
let pinch = null, tp = null, lastTap = 0, tapT;
const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
orig.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && !R.penOn && !Lock.on()) { if (R.stroke) { R.stroke = null; R.sEl?.remove(); } const r = stage.getBoundingClientRect(), mx = (box('ns-zoom') && (box('ns-zoom', null), orig.classList.remove('lock'), chrome()), (e.touches[0].clientX + e.touches[1].clientX) / 2), my = (e.touches[0].clientY + e.touches[1].clientY) / 2; pinch = { d: dist(e.touches), z: R.z, fx: (mx - r.left) / r.width, fy: (my - r.top) / r.height }; tp?.ctrl?.cancel(); tp = null; } }, { passive: true });
const dropSwipe = () => { const c = tp?.ctrl; tp = null; c?.abort(150); }; // Android took the finger away: the page goes back
orig.addEventListener('touchcancel', dropSwipe); orig.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') dropSwipe(); });
orig.addEventListener('touchmove', (e) => { if (hold) { if (pick) stretch(e.touches[0].clientX, e.touches[0].clientY); if (e.cancelable) e.preventDefault(); return; } if (!pinch || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); zoomTo(pinch.z * dist(e.touches) / pinch.d, pinch.fx, pinch.fy, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); }, { passive: false });
orig.addEventListener('touchend', (e) => { if (pinch && !e.touches.length) { setTimeout(() => pinch = null, 50); showPage(); } });
function zoomTo(z, fx, fy, cx, cy) { R.z = Math.max(1, Math.min(5, z)); size(); const r = stage.getBoundingClientRect(); orig.scrollLeft += r.left + fx * r.width - cx; orig.scrollTop += r.top + fy * r.height - cy; }
orig.addEventListener('pointerdown', (e) => { if (!e.isPrimary || drawing() || (e.pointerType === 'pen' ? R.tool : R.penOn)) return; const d = tp = { x: e.clientX, y: e.clientY, t: Date.now(), el: e.target };
  setTimeout(async () => { if (tp !== d || pinch || d.scrolled || (d.far || 0) > 24) return; tp = null; if (plainOn()) return toast(ORIGINAL()); clearSel(); hold = true; await d.ctrl?.cancel(); if (hold) defineAt(d.x, d.y); }, 520); });
let hold = false; for (const t of ['pointerup', 'pointercancel']) orig.addEventListener(t, (e) => { if (t === 'pointerup' || e.pointerType !== 'touch') setTimeout(() => hold = false, 0); });
// Android may stop telling where the finger is (pointercancel) while it still rests on the glass: only touchend says that it left
for (const t of ['touchend', 'touchcancel']) orig.addEventListener(t, (e) => { if (!e.touches.length) setTimeout(() => { hold = false; tp = null; }, 0); });
orig.addEventListener('pointermove', (e) => { if (hold && pick) stretch(e.clientX, e.clientY); });
orig.addEventListener('pointermove', (e) => {
  if (!tp || drawing() || pinch || hold) return; if (Lock.on()) { tp.far = Math.max(tp.far || 0, Math.hypot(e.clientX - tp.x, e.clientY - tp.y)); return; }
  const dx = e.clientX - tp.x, dy = e.clientY - tp.y;
  tp.far = Math.max(tp.far || 0, Math.hypot(dx, dy)); if (tp.far > 10) tp.moved = true;
  if (flat() && !tp.ctrl && Math.abs(dx) > 16 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
    const dir = dx < 0 ? 1 : -1;
    Tmod?.finishNow(); const p = R.pos.p + dir;
    const st = Tmod ? Tmod.effectiveStyle(P.turn) : 'none';
    if (st !== 'none' && dir > 0 && p <= R.N) { // back a page: that one must be drawn first, so it turns on letting go
      tp.dir = dir; const was = { ...R.pos }, front = Tmod.snapOrig(orig, stage, cv);
      const grabY = Math.max(0.05, Math.min(0.95, (e.clientY - orig.getBoundingClientRect().top) / (orig.clientHeight || 1)));
      tp.ctrl = Tmod.startTurn({ view: $('#view'), style: st, dir, front, grabY, onCommit: hapticTick, onCancel: () => { R.pos = was; return showPage(); } });
      R.pos = { p, o: 0 }; showPage(); // the next page is there under the fold
    }
  }
  if (tp.ctrl) {
    const W = orig.clientWidth || 390;
    pace(tp, e); tp.ctrl.set(carried(tp.dir, dx, W));
  }
}); orig.addEventListener('scroll', () => { if (pick) placeEnds(); if (tp) tp.moved = tp.scrolled = true; }); orig.addEventListener('contextmenu', (e) => e.preventDefault());
const swipe = (e) => { if (!tp || drawing() || pinch) return; const dx = e.clientX - tp.x, dy = e.clientY - tp.y, t = Math.max(1, Date.now() - tp.t), ctrl = tp.ctrl, was = tp; tp = null; if (Lock.on()) { if (t < 450 && (!$('#def').hidden || pick)) clearSel(); return; }
  if (ctrl) {
    letGo(was, ctrl, dx, t, orig.clientWidth || 390); return;
  }
  if (flat() && Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) return turn(dx < 0 ? 1 : -1);
  if (e.type !== 'pointerup' || t > 400 || Math.hypot(dx, dy) > 12) return; if (!$('#def').hidden || pick) return clearSel(); if (e.target.dataset?.id && !plainOn()) return noteSheet(e.target.dataset.id); const now = Date.now();
  if (now - lastTap < 300) { clearTimeout(tapT); lastTap = 0; const r = stage.getBoundingClientRect(); zoomTo(R.z > 1.05 ? 1 : 2.2, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.clientX, e.clientY); return showPage(); }
  lastTap = now; tapT = setTimeout(() => { $('#rd').classList.toggle('clean'); warmAi(); }, 300); };
orig.addEventListener('pointerup', swipe); orig.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (tp && t && e.touches.length === 0) { const dx = t.clientX - tp.x, dy = t.clientY - tp.y; if (tp.ctrl || (flat() && Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy))) swipe({ type: 'touchend', clientX: t.clientX, clientY: t.clientY, target: e.target }); } });

/* the reading lock (lock.js): the volume buttons turn the page; an original page taller than the screen is first read to its end */
const ORIGINAL = () => `To ${Lock.on() ? 'look a word up' : 'mark words'}, tap the bulb and get the original page back`;
$('#foot .bulb').append(icon('bulb')); $('#foot .bulb').onclick = plainTap; Lock.button($('#lock'));
Lock.setup({ toast, still: stillScreen, changed: (v) => { clearSel(); if (v) { stopListen(); podInst?.stop(); window.__news?.quiet?.(); splMod?.closeSplit(); document.activeElement?.blur?.(); R.pen0 = null; } if (v && R.id) { setTool(null); $('#rd').classList.add('clean'); } plainSync(); }, turn: async (d) => {
  touched = Date.now(); R.still = false; if (!R.x || !$('#wait').hidden) return; clearSel(); const at = R.pos.p, end = () => orig.scrollHeight - orig.clientHeight;
  if (R.mode === 'page' && !plainOn() && end() > 6 && (d > 0 ? orig.scrollTop < end() - 6 : orig.scrollTop > 6)) return orig.scrollTo({ top: orig.scrollTop + d * (orig.clientHeight - 48), behavior: 'instant' });
  await turn(d); if (d < 0 && R.mode === 'page' && R.pos.p !== at) orig.scrollTop = end();
} });

/* start: paint instant snapshot on frame 1 before IndexedDB opens, then hydrate seamlessly */
$('#libDiscover').append(icon('discover')); $('#libDiscover').onclick = () => openDiscoverSheet();
const openNews = () => { window.__learn?.close(); return import('./news.js').then((m) => m.open(newsCtx())); }; $('#libNews').onclick = openNews;
// held down for a moment, a Gemini button listens instead of opening
function holdDown(el, f) {
  let t = 0, did = false, x = 0, y = 0; const off = () => clearTimeout(t);
  el.addEventListener('pointerdown', (e) => { did = false; x = e.clientX; y = e.clientY; off(); t = setTimeout(() => { did = true; try { navigator.vibrate?.(12); } catch { /* fine */ } f(); }, 480); });
  el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) off(); }); for (const e of ['pointerup', 'pointerleave']) el.addEventListener(e, off); el.addEventListener('pointercancel', () => { off(); did = false; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => { if (did) { did = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
const newsCtx = () => ({ hold: holdDown, toast, S, sheet, closeSheet, connectSheet, aaSheet, copy, syncSoon, syncNow: () => syncNow(), goLesson: more.goLesson, lookupOn: lookupSetting, companySheet: (n) => More.companySheet(more, n), getDisplay: () => ({ ...P }) });
/* one box for any question, and the home screen widgets */
const readDoc = async (id, f) => { const pdf = await openPdf(f, true), x = extractor(pdf); await loadScans(id, x); return { N: pdf.numPages, text: async (p) => pdf.epub ? (await pdf.raw(p)).text : x.textOf(p), close: () => pdf.destroy() }; };
const askCtx = () => ({ h, sheet, closeSheet, toast, connectSheet, openDoc: readDoc, goTo: more.goTo, onClose: (f) => { onClose = f; } });
const openAsk = (o) => Promise.all([import('./ask.js'), import('./news.js')]).then(([m, N]) => { N.prime(newsCtx()); m.openAsk(askCtx(), o); }).catch(() => toast('Could not open the question box'));
let widT = 0; const widgetsSoon = () => { if (!window.Native?.widgets) return; clearTimeout(widT); widT = setTimeout(() => { if (Native.widgetsOn()) import('./widgets.js').then((m) => m.push({ kindOf, pctOf, categoryOf })).catch(() => {}); }, 1500); };
window.__openAt = async (to) => { // a tap on a widget
  const i = to.indexOf(':'), what = i < 0 ? to : to.slice(0, i), id = to.slice(i + 1); if (what === 'book') return __goBook(id);
  closeSheet(); if (R.id) closeBook(); window.__learn?.close(); window.__news?.close();
  if (what === 'news') { const N = await import('./news.js'); if (!await N.openById(newsCtx(), id)) toast('That story is from an earlier day. Here is today’s news.'); } else if (what === 'lesson') more.goLesson(id); else if (what === 'stats') statsSheet(); else if (what === 'ask' || what === 'voice') openAsk({ voice: what === 'voice' }); else if (what === 'brief') { const N = await import('./news.js'); await N.openBrief(newsCtx()); }
};
// Android starts this round every two hours, and shortly before 6 (Worker.java)
window.__quiet = (morning, no) => import('./quiet.js').then((m) => m.work({ ...newsCtx(), fresh: widgetsSoon }, { morning, tell: (o) => Native.tell(JSON.stringify(o)) })).catch(() => {}).finally(() => Native.quietDone(no));
// while the library lies open and nobody touches it, the words of the books are read for "Only my books"
let prepOn = false; setInterval(() => { const idle = () => !document.hidden && !R.id && $('#sheet').hidden && !($('#learn') && !$('#learn').hidden) && !($('#news') && !$('#news').hidden) && Date.now() - touched > 2e4 && !importing; if (prepOn || !S.booted || !idle()) return; prepOn = true; import('./library-search.js').then((m) => m.prepare({ openDoc: readDoc }, () => !idle())).catch(() => {}).finally(() => { prepOn = false; }); }, 3e4);
$('#askBox').onclick = () => openAsk(); $('#askMic').append(icon('mic')); $('#askMic').onclick = () => openAsk({ voice: true }); if (window.Native?.voice) holdDown($('#askBox'), () => openAsk({ voice: true })); $('#askMic').hidden = typeof window.Native?.voice !== 'function';
const openXray = () => import('./xray.js').then((m) => m.openXray({ R, S, h, sheet, closeSheet, toast, jump: (p, o = 0) => { $('#rd').classList.add('clean'); jump(p, o); }, connectSheet, onClose: (f) => { onClose = f; } }));
const openRecall = () => import('./recall.js').then((m) => m.openRecall({ S, h, sheet, closeSheet, syncSoon, goTo: more.goTo, goLesson: more.goLesson, openNews }));
const openCourse = () => { window.__news?.close(); return import('./learn.js').then((m) => m.open({ toast, S, File, Cloud, syncSoon, aaSheet, copy, getDisplay: () => ({ ...P }) })); }; $('#libLearn').onclick = openCourse;
$('#libAa').append(icon('aa')); $('#libAa').onclick = aaSheet; display(false);
$('#libStats').append(icon('chart')); $('#libStats').onclick = () => statsSheet(); $('#libNotes').append(icon('quote')); $('#libNotes').onclick = () => notesSheet();
if (File.web) { $('#empty p').textContent = 'PDF, EPUB and more, from your Google Drive or this device. Your highlights and notes are saved inside the file in Drive.'; navigator.storage?.persist?.().catch(() => {}); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); }
let bootWas = '', bootLast = null;
try { bootWas = localStorage.getItem('ns-open') || ''; bootLast = localStorage.getItem('ns-last'); } catch { /* fine */ }
if (bootWas) mem('ns-open', '');
if (bootWas && bootLast) paintBookSnap(bootLast); else paintLibSnap();
S.onbooks = () => { if (!R.id && !bootWas) library(true); };
S.boot().then(() => {
  if (S.lost) setTimeout(() => sheet('Your books could not be loaded', h('p', {}, 'This device did not let Nightstand open its storage. Nothing was deleted.'), h('p', { class: 'dim' }, 'Close Nightstand completely and open it again. If the device is nearly full, make some room first.')), 400);
  if (File.web && File.cloud.renew()) return;
  if (location.hash) history.replaceState(null, '', location.pathname); Native.ready(); syncNow();
  if (!File.cloud.connected() && folders().length) setTimeout(() => autoSync().catch(() => {}), 4000);
  if (pendingOpen && S.books.has(pendingOpen) && !R.id) { const id = pendingOpen; pendingOpen = null; openBook(id); }
  else if (bootWas && bootLast && S.books.has(bootLast) && !R.id) openBook(bootLast, null, true);
  else if (bookSnapShown) { bookSnapShown = null; $('#rd').hidden = true; $('#lib').hidden = false; tint(); library(true); }
  // Warm PDF.js module & worker when idle so tapping a PDF is instant
  const warm = () => { if (!lib && !document.hidden && Date.now() >= turningUntil) engine().catch(() => {}); };
  typeof requestIdleCallback === 'function' ? requestIdleCallback(warm, { timeout: 1500 }) : setTimeout(warm, 700);
});
let touched = Date.now(); /* the volume buttons, while the page is locked */  for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { touched = Date.now(); }, true);
setInterval(() => { const onNews = !R.id && window.__newsActive?.(); if ((R.id || window.__learnActive?.() || onNews) && !document.hidden && (R.speak || podInst?.isActive() || Date.now() - touched < 18e4)) { const b = S.books.get(R.id), id = R.id || (onNews ? 'news' : 'course'); Cloud.noteRead(id, (e) => { e.m++; labelRead(id, e, b, onNews); }); } }, 6e4);
setInterval(() => { if (!document.hidden) { syncNow(); checkNews(); } }, 6e4); // about once a minute while visible
window.__ns = { Dirs, dirCtx, folders, addFolder, fileSheet, bake, importMany, idFor, More, more, Col, brighten, R, S, File, Cloud, openFile, syncNow, look, autoSync, saveDrive, scanPages, sentences, pushAll, copyToDrive, openBook, openLink, openNews, openAsk, openXray, openRecall, openTableAi, openRecap, openBookMap, openConcepts, toggleSplit, togglePodcast, ensurePod, stopListen, setMode, getLens, statsSheet, renameBook, findRightName, suggestName, citeText, setColMap, setQueue, turn, sortOld, sortOnline, openDiscoverSheet, discCtx, driveSheet, bookSheet, getCov, covCtx, understandSheet, isBook, kindOf, categoryOf, plainTap, plains, colCtx };
// what a book, the course or the news is called and where it belongs, kept with its pages
function labelRead(id, e, b, onNews) { if (!R.id) { e.k = onNews ? 'n' : 'c'; e.t = onNews ? 'Finance news' : 'Course'; e.shelf = onNews ? 'Finance news' : 'Course'; } if (b) { e.k = b.web ? 'a' : 'b'; e.kind = kindOf(b); const sh = categoryOf(b); if (sh) e.shelf = sh; if (b.title) e.t = b.title; } }
Pages.setup({ listening: () => !!(R.speak || podInst?.isActive()), read: (id) => Cloud.noteRead(id, (e) => labelRead(id, e, S.books.get(id), id === 'news')),
  screen: () => { // the piece of the book on the screen, in pages of the book itself: the same on a phone and on a tablet
    if (!R.id || !R.x || !$('#wait').hidden) return null; if (R.mode === 'page') return { id: R.id, a: R.pos.p - 1, b: R.pos.p }; if (!R.sec || !R.sec.chars) return null;
    const n = (R.sec.b - R.sec.a + 1) / R.pages, a = R.sec.a - 1 + R.page * n; return { id: R.id, a, b: a + n }; },
  story: () => { if (R.id) return null; if (window.__newsActive?.()) { const lit = document.querySelector('#news .nw-bulb-box:not([hidden])'); return { id: 'news', key: window.__news.story(), kind: lit ? 1 : 0, body: lit || document.querySelector('#news .nw-body'), view: window.__news.scroller() }; } return window.__learnActive?.() ? { id: 'course', key: document.querySelector('#learn .ln')?.dataset.id, kind: 0, body: document.querySelector('#learn .ln-body'), view: window.__learn.scroller() } : null; } });
window.__turnDone = () => Tmod?.finishNow();
window.__back = () => { if (Lock.on() && $('#sheet').hidden) { clearSel(); getSelection()?.removeAllRanges(); toast('Locked. Hold the lock to unlock.'); } else if (!$('#sheet').hidden) { if (sheetBack) { const f = sheetBack; sheetBack = null; f(); } else closeSheet(); } else if (!$('#def').hidden || (R.id && !$('#sel').hidden)) clearSel(); else if (window.__newsBack?.()) ; else if (window.__learnBack?.()) ; else if (splMod?.back()) ; else if (R.tool) setTool(null); else if (podInst?.isActive()) { podInst.stop(); chrome(); } else if (R.speak) stopListen(); else if (R.id) closeBook(); else return false; return true; };
// saves that could not reach the PDF (no internet, app closed) go out when the connection returns, the app comes back, or every few minutes while any wait
let pushJob = null, pushAgain = false;
addEventListener('offline', () => { if (!R.id) syncBar(); }); addEventListener('online', () => { if (!R.id) syncBar(); syncNow(); setTimeout(pushAll, 1500); });
function pushAll() {
  if (importing || navigator.onLine === false) return Promise.resolve();
  if (pushJob) { pushAgain = true; return pushJob; }
  return pushJob = (async () => {
    try {
      do {
        pushAgain = false;
        for (const [id, b] of [...S.books]) if (unsaved(b) && !b.drive.off && R.id !== id && (File.cloud.connected() || !File.isDrive(b.drive.uri))) await saveDrive(id);
        await pushPhone();
      } while (pushAgain && !importing && navigator.onLine !== false);
    } finally { pushJob = null; }
  })();
}
const checkNews = () => { try { const c = JSON.parse(localStorage.getItem('ns-news-v1') || 'null'); if (!c || navigator.onLine === false) return; const d = new Date(Date.now() - 6 * 36e5), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!(c.day >= today)) import('./news.js').then((m) => m.checkMorning()).catch(() => {}); } catch { /* ignore */ } };
setTimeout(pushAll, 4000); setTimeout(checkNews, 5000); setTimeout(sortOld, 6000); setTimeout(() => { if (!document.hidden && !R.id) getCov().then((C) => C.startIdleCovers(covCtx())).catch(() => {}); }, 9000); setInterval(() => { if (!document.hidden && [...S.books.values()].some((b) => (unsaved(b) && !b.drive.off) || (onPhone(b) && phoneSync()))) pushAll(); }, 120000); setInterval(() => { if (!document.hidden && !R.id) { sortOnline(); brighten().catch(() => {}); } }, 25000);
addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(widT); if (window.Native?.widgets && Native.widgetsOn()) import('./widgets.js').then((m) => m.push({ kindOf, pctOf, categoryOf })).catch(() => {}); } else { setTimeout(pushAll, 1500); syncNow(); checkNews(); if (!File.cloud.connected() && folders().length) setTimeout(() => autoSync().catch(() => {}), 3000); } });
setTimeout(() => More.checkFeeds(more), 9000);
window.__resume = () => { if (!document.hidden) { setTimeout(() => More.checkFeeds(more), 4000); setTimeout(pushAll, 1500); syncNow(); checkNews(); } };
window.__online = () => { setTimeout(pushAll, 1500); syncNow(); checkNews(); };
window.__bgSync = () => { window.Native?.bgAck?.(); checkNews(); if (!File.cloud.connected() || navigator.onLine === false) return; syncNow(false, true); if ([...S.books.values()].some((b) => (unsaved(b) && !b.drive.off) || (onPhone(b) && phoneSync()))) pushAll(); };
window.__bgState = () => { if (!$('#sheet').hidden && (sheetKind === 'drive' || sheetKind === 'connect')) (sheetKind === 'drive' ? driveSheet : connectSheet)(); };
