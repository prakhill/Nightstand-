// Real covers for books (never articles, papers, or bills). Lazy-loaded; all network calls go through /_web.
import { isBook } from './kinds.js';
const RETRY_MS = 30 * 86400e3;
const MAX_SYNC_BYTES = 61440; // 60 KB
const BILL_RE = /\b(invoice|receipt|statement|bill|payslip|tax\s*return|form\s*16|it\s*return|boarding\s*pass|ticket|voucher|challan)\b/i;

export function isBookForCover(b) {
  if (!isBook(b)) return false;
  if (BILL_RE.test(b.title || '')) return false;
  return true;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[\u2019\u2018']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const toks = (s) => norm(s).split(' ').filter((w) => w.length > 2 && !/^(the|and|for|with|from|edition|vol|volume|pdf|epub|book)$/.test(w));

const ABOUT = /\b(summary|study guide|workbook|analysis|companion|cliffs?notes|sparknotes)\b/i; // books about the book
const VAGUE = /^(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|notes?|chapter|document|untitled|file|scan|copy|draft|final|report|test|part|unit|module|lecture|page|paper|download|new|\d+)$/;
export function agrees(bookTitle, bookAuthor, candTitle, candAuthor) {
  if (ABOUT.test(candTitle || '') && !ABOUT.test(bookTitle || '')) return false;
  const bt = toks(bookTitle), ct = toks(candTitle);
  if (!bt.length || !ct.length) return false;
  const cSet = new Set(ct);
  let hit = 0;
  for (const w of bt) if (cSet.has(w)) hit++;
  const ratio = hit / Math.min(bt.length, ct.length);
  if (ratio < 0.6 || hit < Math.min(2, bt.length)) return false;
  const ba = toks(bookAuthor), ca = new Set(toks(candAuthor));
  if (ba.length && ca.size) return ba.some((w) => ca.has(w));
  // no author to go by: only the same title will do, with or without its subtitle, and never a file that is just called "Three" or "Notes"
  if (bt.length === 1 && VAGUE.test(bt[0])) return false;
  const core = (s) => String(s).split(/[:(\u2013\u2014]| - /)[0], same = (a, b) => { const x = new Set(toks(a)), y = new Set(toks(b)), n = [...x].filter((w) => y.has(w)).length; return n > 0 && n / (x.size + y.size - n) >= 0.75; };
  return [bookTitle, core(bookTitle)].some((a) => [candTitle, core(candTitle)].some((b) => same(a, b)));
}

// Check if a rendered PDF page 1 canvas looks like a real cover (mostly image/colour, little running text).
export function looksLikeCover(canvas, textLen = 0) {
  if (!canvas || !canvas.width || !canvas.height) return false;
  if (textLen > 450) return false;
  const sw = 48, sh = 72;
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, sw, sh);
  const d = ctx.getImageData(0, 0, sw, sh).data;
  c.width = c.height = 0;
  let nonWhite = 0, colorful = 0;
  const n = sw * sh;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (r < 238 || g < 238 || b < 238) nonWhite++;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 22) colorful++;
  }
  const nw = nonWhite / n, cf = colorful / n;
  return nw > 0.24 || cf > 0.08;
}

async function webJson(url) {
  const r = await fetch('/_web?u=' + encodeURIComponent(url) + '&max=180000').catch(() => null);
  if (!r || !r.ok) return null; // null: no answer; that is not the same as "no cover exists"
  try { return await r.json(); } catch { return null; }
}

async function webBlob(url) {
  const r = await fetch('/_web?u=' + encodeURIComponent(url) + '&max=350000').catch(() => null);
  if (!r || (!r.ok && (r.status >= 500 || r.headers.get('X-Err') === 'web'))) return undefined; // the connection dropped: that says nothing about the cover
  if (!r.ok) return null;
  const bl = await r.blob();
  return bl && bl.size > 500 ? bl : null;
}

// Validate image dimensions, aspect ratio, non-blank/entropy, and scale to ~360px wide JPEG.
export async function validateAndScale(blob, maxW = 360) {
  if (!blob || blob.size < 400) return null;
  const u = URL.createObjectURL(blob);
  try {
    const img = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = u;
    });
    const w = img.naturalWidth, h = img.naturalHeight;
    if (w < 100 || h < 140) return null;
    const ar = w / h;
    if (ar < 0.45 || ar > 0.95) return null;
    // Entropy / blank check on 32x48 sample
    const sc = document.createElement('canvas');
    sc.width = 32; sc.height = 48;
    const sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0, 32, 48);
    const d = sctx.getImageData(0, 0, 32, 48).data;
    sc.width = sc.height = 0;
    let sum = 0, sum2 = 0, n = 32 * 48;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      sum += lum; sum2 += lum * lum;
    }
    const mean = sum / n, variance = sum2 / n - mean * mean;
    if (variance < 65) return null; // blank or flat placeholder
    // Scale to 360px wide JPEG
    const tw = Math.min(maxW, w), th = Math.round(h * tw / w);
    const out = document.createElement('canvas');
    out.width = tw; out.height = th;
    out.getContext('2d').drawImage(img, 0, 0, tw, th);
    const res = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.82));
    out.width = out.height = 0;
    return res;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(u);
  }
}

export async function searchCandidates(title, author = '', isbn = '', limit = 8, first = false) {
  const out = [], seen = new Set(); let heard = 0;
  const add = (c) => { if (!seen.has(c.url) && out.length < limit) { seen.add(c.url); out.push(c); } };
  // the covers a book shop shows: the edition people know, clean and sharp
  const ap = await webJson(`https://itunes.apple.com/search?media=ebook&entity=ebook&limit=8&country=us&term=${encodeURIComponent((title.split(/[:(]/)[0] + ' ' + (author || '')).trim())}`);
  if (ap) heard++;
  for (const it of ap?.results || []) {
    if (!/^https:\/\/[\w.-]+\.mzstatic\.com\//.test(it.artworkUrl100 || '') || !agrees(title, author, it.trackName, it.artistName)) continue;
    add({ mode: 'ap', id: String(it.trackId), url: it.artworkUrl100.replace(/\/\d+x\d+bb\.(jpg|png)$/, '/600x600bb.jpg'), title: it.trackName, author: it.artistName });
    if (out.length >= 4) break;
  }
  if (isbn) {
    const clean = String(isbn).replace(/[^0-9X]/gi, '');
    if (clean.length === 10 || clean.length === 13) {
      add({ mode: 'ol', id: 'isbn:' + clean, url: `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg?default=false`, title, author });
    }
  }
  if (first && out.length) { out.heard = heard; return out; }
  const q = encodeURIComponent(title.trim());
  const aq = author ? '&author=' + encodeURIComponent(author.trim()) : '';
  const ol = await webJson(`https://openlibrary.org/search.json?title=${q}${aq}&limit=8&fields=title,author_name,cover_i,isbn`);
  if (ol) heard++;
  if (ol?.docs?.length) {
    for (const d of ol.docs) {
      const ca = (d.author_name || []).join(' ');
      if (!agrees(title, author, d.title, ca)) continue;
      if (d.cover_i) add({ mode: 'ol', id: String(d.cover_i), url: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg?default=false`, title: d.title, author: ca });
    }
  }
  if (out.length < limit) {
    const gq = encodeURIComponent(`intitle:${title.trim()}` + (author ? `+inauthor:${author.trim()}` : ''));
    const gb = await webJson(`https://www.googleapis.com/books/v1/volumes?q=${gq}&maxResults=6`);
    if (gb) heard++;
    if (gb?.items?.length) {
      for (const it of gb.items) {
        const v = it.volumeInfo || {};
        const ca = (v.authors || []).join(' ');
        if (!agrees(title, author, v.title, ca)) continue;
        const thumb = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail;
        if (thumb) {
          const u = thumb.replace(/^http:/, 'https:').replace(/&edge=curl/g, '');
          add({ mode: 'gb', id: it.id, url: u, title: v.title, author: ca });
        }
      }
    }
  }
  out.heard = heard;
  return out;
}

export async function fetchCoverForBook(id, ctx) {
  const { S, lookupOn, covers, library } = ctx;
  const b = S.books.get(id);
  if (!b || !isBookForCover(b) || !lookupOn() || navigator.onLine === false) return false;
  if (b.cover?.manual && !b.cover.url) return false;
  if (b.cover?.mode === 'own' || b.cover?.mode === 'ap' || b.cover?.mode === 'ol' || b.cover?.mode === 'gb') {
    // If synced from another device and local blob is missing, fetch the synced URL
    if (b.cover.url && !await S.getFile('cover:' + id)) {
      const bl = await webBlob(b.cover.url);
      const sc = await validateAndScale(bl);
      if (sc) { await S.putFile('cover:' + id, sc); covers.delete(id); library(true); return true; }
    }
    return false;
  }
  if (b.coverMiss && Date.now() - b.coverMiss < RETRY_MS) return false;
  const tried = new Set(); let heard = 0, dropped = false;
  for (const first of [true, false]) for (const c of await searchCandidates(b.title || '', b.author || '', b.isbn || '', 5, first).then((l) => { heard += l.heard; return l; })) { // the shop first; the libraries when its picture fails
    if (tried.has(c.url)) continue; tried.add(c.url);
    const bl = await webBlob(c.url); if (bl === undefined) dropped = true;
    const sc = await validateAndScale(bl);
    if (sc) {
      await S.putFile('cover:' + id, sc);
      covers.delete(id);
      b.cover = { mode: c.mode, id: c.id, url: c.url, at: Date.now() };
      delete b.coverMiss;
      S.save('books', id, b);
      library(true);
      return true;
    }
  }
  if (!heard || dropped || navigator.onLine === false) return false; // the internet went away: try again later
  b.coverMiss = Date.now();
  S.save('books', id, b);
  return false;
}

// Slow background idle sweep: at most 1 book every 20s (~3/min), never during reading or page turns.
let idleTimer = null, idleBusy = false; const seenNow = new Set(); // each book is looked at once per start, so one that fails never holds up the rest
export function startIdleCovers(ctx) {
  if (idleTimer) return;
  addEventListener('online', () => seenNow.clear());
  const tick = async () => {
    if (idleBusy || document.hidden || ctx.R.id || !ctx.lookupOn() || navigator.onLine === false) return;
    idleBusy = true;
    try {
      for (const [id, b] of ctx.S.books) {
        if (ctx.R.id || document.hidden) break;
        if (seenNow.has(id)) continue; seenNow.add(id);
        if (!isBookForCover(b)) continue;
        const needsSyncBlob = b.cover?.url && !b.cover.data && !await ctx.S.getFile('cover:' + id);
        const needsCustomBlob = b.cover?.mode === 'custom' && b.cover.data && !await ctx.S.getFile('cover:' + id);
        if (needsCustomBlob) {
          const r = await fetch(b.cover.data).catch(() => null);
          if (r?.ok) { await ctx.S.putFile('cover:' + id, await r.blob()); ctx.covers.delete(id); ctx.library(true); }
          break;
        }
        const needsSearch = !b.cover && (!b.coverMiss || Date.now() - b.coverMiss >= RETRY_MS);
        if (needsSyncBlob || needsSearch) {
          await fetchCoverForBook(id, ctx);
          break; // at most 1 book per tick!
        }
      }
    } finally { idleBusy = false; }
  };
  idleTimer = setInterval(tick, 20000);
}

export async function openCoverPicker(id, ctx) {
  const { S, h, sheet, closeSheet, toast, lookupOn, covers, library, madeCoverEl } = ctx;
  const b = S.books.get(id); if (!b) return;
  const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:12px;margin-top:14px' });
  const status = h('p', { class: 'dim', style: 'margin:8px 0 0' }, lookupOn() ? 'Looking for covers…' : 'Online lookups are off.');

  const pickChoice = async (mode, blob, extra = {}) => {
    if (blob) await S.putFile('cover:' + id, blob);
    else if (mode === 'made') await S.putFile('cover:' + id, null).catch(() => {});
    covers.delete(id);
    b.cover = { mode, manual: true, at: Date.now(), ...extra };
    delete b.coverMiss;
    S.save('books', id, b);
    closeSheet();
    library(true);
    toast(extra.localOnly ? 'Cover saved on this device only (over 60 KB)' : 'Cover updated');
  };

  // Made cover option
  const madeBox = h('button', { class: 'cv', 'aria-label': 'Made cover', onclick: () => pickChoice('made', null) }, madeCoverEl(b));
  grid.append(madeBox);

  // Own first page option (if we have a file)
  const ownBtn = h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: async () => {
    await ctx.makeOwnCover(id, true);
    b.cover = { mode: 'own', manual: true, at: Date.now() };
    S.save('books', id, b);
    closeSheet(); library(true); toast('Using book’s own first page');
  } }, 'Use book’s own first page');

  // Device picture option
  const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const f = fileIn.files?.[0]; if (!f) return;
    const sc = await validateAndScale(f, 360);
    if (!sc) return toast('Could not use that picture');
    if (sc.size <= MAX_SYNC_BYTES) {
      const data = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(sc); });
      await pickChoice('custom', sc, { data });
    } else {
      await pickChoice('custom', sc, { localOnly: true });
    }
  } });
  const devBtn = h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => fileIn.click() }, 'Choose picture from device');

  sheet('Change cover', status, grid, ownBtn, devBtn, fileIn);

  if (lookupOn() && navigator.onLine !== false) {
    const cands = await searchCandidates(b.title || '', b.author || '', b.isbn || '', 8);
    let shown = 0;
    for (const c of cands) {
      const bl = await webBlob(c.url);
      const sc = await validateAndScale(bl);
      if (!sc) continue;
      shown++;
      const u = URL.createObjectURL(sc);
      const btn = h('button', { class: 'cv', 'aria-label': c.title || 'Cover option', onclick: () => { URL.revokeObjectURL(u); pickChoice(c.mode, sc, { id: c.id, url: c.url }); } }, h('img', { src: u, alt: '' }));
      grid.append(btn);
    }
    status.textContent = shown ? `${shown} online cover${shown === 1 ? '' : 's'} found (tap one to choose):` : 'No matching online covers found.';
  }
}
