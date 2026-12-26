// Finds the real title and author of a book with a messy file name, cheapest first:
// (a) inside the file (EPUB/PDF info, ISBN-10/13 in first/last pages), (b) cover/title page (or offline OCR), (c) Open Library free API.
// Loaded only when needed. Books only: never articles, research papers, reports, bills or other documents.

import { isBook as isBookKind } from './kinds.js';

const JUNK = /^(microsoft\s+(word|powerpoint|excel)|untitled|document\d*|scan\d*|img[_ -]?\d+|adobe\s+|acrobat|pages|google\s+docs|calibre|latex|presentation|slide|book\d*|file\d*|new\s+doc|draft|output|export|print|converted|index|chapter\s*\d+|ch\d+|none|[(\[\"']?(unknown|anonymous|unspecified)( author)?[)\]\"']?|author|user|owner|admin|administrator|null|n\/a|\d+)$/i;
const NOT_BOOK = /\b(annual\s+report|quarterly\s+results|earnings\s+call|balance\s+sheet|income\s+statement|cash\s+flow\s+statement|bank\s+statement|account\s+statement|contract\s+note|tax\s+invoice|invoice|receipt|electricity\s+bill|water\s+bill|gas\s+bill|broadband\s+bill|mobile\s+bill|phone\s+bill|utility\s+bill|boarding\s+pass|e-?ticket|train\s+ticket|flight\s+ticket|payslip|salary\s+slip|form\s+16|itr|working\s+paper|arxiv|preprint|abstract|doi:|10\.\d{4,9}\/)\b/i;
const MESSY = /(^|\b)(scan\d+|img[_-]?\d+|doc(ument)?\d*|untitled|final|copy|v\d+|z-?lib|libgen|oceanofpdf|pdfdrive|annas[-_ ]?archive|epub|pdf|ocr)(\b|$)|^[\d\s._-]+$|^[a-f0-9]{12,}$|__|_\d+\(\d+\)|\(\d+\)$|^97[89][\d-]{9,}/i;

export const lookupOn = (v) => { if (v !== undefined) try { localStorage.setItem('ns-lookup', v ? 'yes' : 'no'); } catch {} try { return localStorage.getItem('ns-lookup') !== 'no'; } catch { return true; } };

export function isMessy(fileName, title) {
  const stem = String(fileName || title || '').replace(/\.(pdf|epub|txt|md)$/i, '').trim();
  if (!stem || /^\d+$/.test(stem)) return true;
  if (MESSY.test(stem)) return true;
  if (!/\s/.test(stem) && (/[_-]/.test(stem) || (stem.length > 14 && /[a-z][A-Z]/.test(stem)))) return true;
  return false;
}

export function isBook(b, text = '') {
  if (!isBookKind(b)) return false;
  const hay = `${b.title || ''} ${b.drive?.title || ''} ${text.slice(0, 2500)}`;
  if (NOT_BOOK.test(hay)) return false;
  if (/(?:^|\n)\s*abstract\s*[:.\n]/i.test(text.slice(0, 2500)) && /(?:references|bibliography|keywords|1\.\s+introduction)/i.test(text.slice(0, 6000))) return false;
  return true;
}

export function cleanMeta(s, fileName = '') {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (!t || t.length < 2 || t.length > 180) return '';
  if (JUNK.test(t) || /^microsoft\s+word\s*[-–]/i.test(t) || /\.(pdf|epub|docx?|pptx?|xlsx?|txt|indd|qxp)$/i.test(t)) return '';
  const fn = String(fileName || '').replace(/\.(pdf|epub|txt|md)$/i, '').trim().toLowerCase();
  if (fn && t.toLowerCase() === fn && isMessy(fileName, t)) return '';
  return t;
}

export function validIsbn13(raw) {
  const d = raw.replace(/[^0-9]/g, ''); if (d.length !== 13 || !(d.startsWith('978') || d.startsWith('979'))) return '';
  let sum = 0; for (let i = 0; i < 12; i++) sum += +d[i] * (i % 2 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === +d[12] ? d : '';
}
export function validIsbn10(raw) {
  const d = raw.replace(/[^0-9xX]/g, '').toUpperCase(); if (d.length !== 10) return '';
  let sum = 0; for (let i = 0; i < 9; i++) sum += +d[i] * (10 - i);
  sum += d[9] === 'X' ? 10 : +d[9];
  return sum % 11 === 0 ? d : '';
}
export function findIsbns(text) {
  const out = [], seen = new Set();
  const add = (x) => { if (x && !seen.has(x)) { seen.add(x); out.push(x); } };
  for (const m of String(text || '').matchAll(/(?:ISBN(?:-1[03])?[:\s]*)?(97[89][\s-]?(?:\d[\s-]?){9}\d)\b/gi)) add(validIsbn13(m[1]));
  for (const m of String(text || '').matchAll(/ISBN(?:-10)?[:\s]*((?:\d[\s-]?){9}[\dxX])\b/gi)) add(validIsbn10(m[1]));
  return out.slice(0, 6);
}

const normWords = (s) => new Set((String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{3,}/g) || []).filter((w) => !/^(the|and|for|with|from|that|this|into|over|book|edition|press|new|vol|part)$/.test(w)));
function agrees(cand, hay) {
  const h = normWords(hay); if (!h.size) return false;
  const tw = [...normWords(cand.title)], aw = [...normWords(cand.author)];
  const tHit = tw.filter((w) => h.has(w)).length, aHit = aw.filter((w) => h.has(w)).length;
  if (tw.length && tHit >= Math.min(2, tw.length) && tHit / tw.length >= 0.5) return true;
  if (tw.length >= 1 && tHit >= 1 && aHit >= 1) return true;
  return false;
}

const cache = (() => { try { return JSON.parse(localStorage.getItem('ns-ol-cache') || '{}'); } catch { return {}; } })();
const saveCache = () => { const ks = Object.keys(cache); while (ks.length > 100) delete cache[ks.shift()]; try { localStorage.setItem('ns-ol-cache', JSON.stringify(cache)); } catch {} };
let lastReq = 0;
async function olFetch(url) {
  if (cache[url]) return cache[url];
  if (!lookupOn() || navigator.onLine === false) throw { code: 'offline' };
  const wait = 550 - (Date.now() - lastReq); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastReq = Date.now();
  const r = await fetch('/_web?u=' + encodeURIComponent(url) + '&max=200000').catch(() => null);
  if (!r?.ok) throw { code: 'offline' };
  const j = await r.json().catch(() => null);
  if (j) { cache[url] = j; saveCache(); }
  return j;
}

async function queryOL({ isbns, title, author }) {
  for (const isbn of isbns) {
    try {
      const j = await olFetch(`https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&fields=title,author_name&limit=3`);
      const d = j?.docs?.[0];
      if (d?.title) return { title: d.title.trim(), author: (d.author_name?.[0] || '').trim(), via: 'isbn' };
    } catch (e) { if (e?.code === 'offline') throw e; }
  }
  if (title) {
    const q = new URLSearchParams({ title, fields: 'title,author_name', limit: '3' });
    if (author) q.set('author', author);
    const j = await olFetch(`https://openlibrary.org/search.json?${q}`);
    const d = j?.docs?.[0];
    if (d?.title) return { title: d.title.trim(), author: (d.author_name?.[0] || '').trim(), via: 'search' };
  }
  return null;
}

// "by Benjamin Graham" is an author, "by first-time analysts. When…" is the middle of a sentence
export const nameLike = (s) => s.length <= 70 && s.split(/\s+/).length <= 9 && /^\p{Lu}/u.test(s) && !/\p{L}{3,}[.;:]\s/u.test(s) && s.split(/\s+/).every((w) => /^[\p{Lu}&(]/u.test(w) || /^(and|de|da|di|van|von|der|den|la|le|bin|ibn|al|el|with|of|the)[,.]?$/i.test(w));
function guessCoverPdf(rowsPages) {
  for (const rows of rowsPages) {
    if (!rows?.length) continue;
    const good = rows.filter((r) => r.t && r.t.trim().length > 1 && r.t.trim().length < 120 && !JUNK.test(r.t.trim()) && !/^\d+$/.test(r.t.trim()));
    if (!good.length) continue;
    const maxS = Math.max(...good.map((r) => r.size || 10));
    const titleLines = good.filter((r) => (r.size || 10) >= maxS * 0.82).slice(0, 3);
    const title = cleanMeta(titleLines.map((r) => r.t.trim()).join(' '));
    if (!title) continue;
    const rest = good.filter((r) => !titleLines.includes(r));
    const by = rest.find((r) => /^by\s+/i.test(r.t.trim()) && nameLike(r.t.trim().replace(/^by\s+/i, '')));
    const author = by ? cleanMeta(by.t.trim().replace(/^by\s+/i, '')) : '';
    return { title, author };
  }
  return null;
}

export function formatLabel(title, author) {
  const t = String(title || '').replace(/\s+/g, ' ').trim(), a = cleanMeta(author);
  if (!t) return '';
  return a && !t.toLowerCase().includes(a.toLowerCase()) ? `${t} - ${a}` : t;
}

export function safeFileName(label, oldName) {
  const ext = String(oldName || '').match(/\.(pdf|epub|txt|md)$/i)?.[0] || '.pdf';
  const clean = String(label || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 120).trim();
  return (clean || 'Book') + ext;
}

/** Suggests a better { title, author, label, sure, offline } for a book, or null if not a book / nothing better found. */
export async function findName(book, pdf, x) {
  const fn = book.drive?.title || book.title || '';
  let text = '', metaTitle = '', metaAuthor = '', metaIsbn = '';
  const rowsPages = [];

  if (pdf.epub) {
    metaTitle = cleanMeta(pdf.title, fn);
    metaAuthor = cleanMeta(pdf.author, fn);
    metaIsbn = pdf.isbn || '';
    const last = Math.max(1, pdf.numPages - 2);
    const ps = [...new Set([...Array.from({ length: Math.min(5, pdf.numPages) }, (_, i) => i + 1), ...Array.from({ length: Math.min(3, pdf.numPages) }, (_, i) => Math.max(1, last + i))])];
    for (const p of ps) text += ((await pdf.raw(p).catch(() => ({ text: '' }))).text || '') + '\n';
  } else {
    const m = await pdf.getMetadata().catch(() => null);
    metaTitle = cleanMeta(m?.info?.Title, fn);
    metaAuthor = cleanMeta(m?.info?.Author, fn);
    const firstN = Math.min(5, pdf.numPages), lastStart = Math.max(firstN + 1, pdf.numPages - 2);
    const ps = [];
    for (let p = 1; p <= firstN; p++) ps.push(p);
    for (let p = lastStart; p <= pdf.numPages; p++) ps.push(p);
    for (const p of ps) {
      const r = await x.raw(p).catch(() => ({ rows: [], text: '' }));
      if (p <= 3) rowsPages.push(r.rows || []);
      text += (r.text || '') + '\n';
    }
    // (b) Scanned cover fallback: offline Tesseract OCR on page 1 if no text on first 2 pages
    if (!text.trim() && pdf.numPages >= 1) {
      try {
        const O = await import('./ocr.js');
        const rows = await O.scan(await pdf.getPage(1));
        O.stop();
        if (rows?.length) { rowsPages.unshift(rows); text = rows.map((r) => r.t).join('\n'); }
      } catch { /* ocr unavailable */ }
    }
  }

  if (!isBook(book, text)) return null;

  const isbns = findIsbns(metaIsbn + '\n' + text);
  const cover = pdf.epub ? null : guessCoverPdf(rowsPages);
  const localTitle = metaTitle || cover?.title || '';
  const localAuthor = metaAuthor || cover?.author || '';
  const hay = `${metaTitle} ${metaAuthor} ${text}`;

  let ol = null, offline = false;
  if (lookupOn() && (isbns.length || localTitle)) {
    try {
      const got = await queryOL({ isbns, title: localTitle, author: localAuthor });
      // Accept an online answer ONLY if its title/author also agrees with text/metadata in the file
      if (got && agrees(got, hay)) ol = got;
    } catch (e) {
      if (e?.code === 'offline') offline = true;
    }
  }

  const bestTitle = ol?.title || localTitle;
  const bestAuthor = ol?.author || localAuthor;
  const label = formatLabel(bestTitle, bestAuthor);
  if (!label) return null;
  // Don't suggest if already essentially the same as current title & clean file name
  if (label.toLowerCase() === (book.title || '').trim().toLowerCase() && !isMessy(fn, book.title)) return null;
  const sure = !!(ol || (metaTitle && metaAuthor));
  return { title: bestTitle, author: bestAuthor, label, sure, offline, source: ol ? ol.via : metaTitle ? 'meta' : 'cover' };
}
