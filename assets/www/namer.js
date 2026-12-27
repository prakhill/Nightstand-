// Finds the real title and author of a book with a messy file name, cheapest first:
// (a) inside the file (EPUB/PDF info, ISBN-10/13 in first/last pages), (b) cover/title page (or offline OCR), (c) Apple Books + Open Library together.
// Loaded only when needed. Books only: never articles, research papers, reports, bills or other documents.

import { isBook as isBookKind } from './kinds.js';
import { best, cleanText, hasNonLatin, isAboutBook, isCollection, norm, sameRightName, scriptMismatch, scriptsOf, titleWords, volumeOf } from './match.js';

const JUNK = /^(microsoft\s+(word|powerpoint|excel)|untitled|document\d*|scan\d*|img[_ -]?\d+|adobe\s+|acrobat|pages|google\s+docs|calibre|latex|presentation|slide|book\d*|file\d*|new\s+doc|draft|output|export|print|converted|index|chapter\s*\d+|ch\d+|table\s+of\s+contents|contents|none|[(\[\"']?(unknown|anonymous|unspecified)( author)?[)\]\"']?|author|user|owner|admin|administrator|null|n\/a|\d+)$/i;
const NOT_BOOK = /\b(annual\s+report|quarterly\s+results|earnings\s+call|balance\s+sheet|income\s+statement|cash\s+flow\s+statement|bank\s+statement|account\s+statement|contract\s+note|tax\s+invoice|invoice|receipt|electricity\s+bill|water\s+bill|gas\s+bill|broadband\s+bill|mobile\s+bill|phone\s+bill|utility\s+bill|boarding\s+pass|e-?ticket|train\s+ticket|flight\s+ticket|payslip|salary\s+slip|form\s+16|itr|working\s+paper|arxiv|preprint|abstract|doi:|10\.\d{4,9}\/)\b/i;
const MESSY = /(^|\b)(scan\d+|img[_-]?\d+|doc(ument)?\d*|untitled|final|copy|v\d+|z-?lib|libgen|oceanofpdf|pdfdrive|annas[-_ ]?archive|epub|pdf|ocr)(\b|$)|^[\d\s._-]+$|^[a-f0-9]{12,}$|__|_\d+\(\d+\)|\(\d+\)$|^97[89][\d-]{9,}/i;
const CONTENTS_HEAD = /^(table\s+of\s+contents|contents|list\s+of\s+(?:stories|chapters|illustrations|figures)|index)$/i;
const TOC_LINE = /(?:\.{2,}|\s{3,})\s*\d{1,4}\s*$|^\s*(?:chapter|ch\.?|part|section)\s+\d+/i;
const LIST_ITEM = /^\s*(?:[•●▪■◦‣⁃∙○*–—\-]|\/|\d+[.)])\s+/;
const CACHE_KEY = 'ns-name-cache-v2';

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

const cache = (() => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; } })();
const saveCache = () => { const ks = Object.keys(cache); while (ks.length > 120) delete cache[ks.shift()]; try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {} };
let lastOlReq = 0;
async function webJson(url, isOl = false) {
  if (cache[url]) return cache[url];
  if (!lookupOn() || navigator.onLine === false) throw { code: 'offline' };
  if (isOl) {
    const wait = 550 - (Date.now() - lastOlReq);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastOlReq = Date.now();
  }
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = ac ? setTimeout(() => ac.abort(), 12000) : null;
  try {
    const r = await fetch('/_web?u=' + encodeURIComponent(url) + '&max=260000', ac ? { signal: ac.signal } : undefined).catch(() => null);
    if (!r?.ok) throw { code: 'offline' };
    const j = await r.json().catch(() => null);
    if (j) { cache[url] = j; saveCache(); }
    return j;
  } finally {
    if (tm) clearTimeout(tm);
  }
}

function mapOlCands(j, via) {
  return (j?.docs || []).filter((d) => d?.title).map((d) => ({
    title: String(d.title).trim(),
    author: Array.isArray(d.author_name) ? d.author_name.filter(Boolean) : [],
    editionCount: typeof d.edition_count === 'number' ? d.edition_count : 0,
    hasCover: !!d.cover_i,
    via,
    src: 'ol',
  }));
}

function mapApCands(j, via) {
  return (j?.results || []).filter((it) => it?.trackName).map((it) => ({
    title: cleanText(it.trackName, 200),
    author: cleanText(it.artistName, 160),
    editionCount: 0,
    hasCover: !!it.artworkUrl100,
    via,
    src: 'ap',
  }));
}

function isbnAgreesHay(cand, hay) {
  const tw = titleWords(cand.title).filter((w) => w.length >= 2);
  const hw = new Set(titleWords(hay));
  if (!tw.length || !hw.size) return false;
  const hit = tw.filter((w) => hw.has(w)).length;
  if (hit < tw.length) return false;
  const auths = Array.isArray(cand.author) ? cand.author : (cand.author ? [cand.author] : []);
  if (auths.length) {
    const aNorm = norm(auths[0]).split(' ').filter((w) => w.length >= 3);
    const last = aNorm[aNorm.length - 1];
    if (last && !norm(hay).includes(last)) return false;
  }
  return true;
}

async function queryOnline({ isbns, title, author, scripts, hay }) {
  let sawOffline = false, sawAny = false;
  const want = { title, author, scripts };

  // (1) ISBN lookup — must still pass match.best() (refuses collections, guides, other volumes, wrong script, mismatched file title)
  for (const isbn of isbns) {
    try {
      const j = await webJson(`https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&fields=title,author_name,edition_count,cover_i&limit=6`, true);
      sawAny = true;
      const cands = mapOlCands(j, 'isbn');
      if (title) {
        const hit = best(cands, want);
        if (hit) return { title: hit.title, author: Array.isArray(hit.author) ? (hit.author[0] || '').trim() : String(hit.author || '').trim(), via: 'isbn' };
      }
      // Fallback when cover/first line was noisy prose: accept ISBN only if its clean title & author literally appear in the file text and pass all refusals
      const safeCands = cands.filter((c) =>
        isbnAgreesHay(c, hay)
        && !scriptMismatch(scripts, c.title)
        && !(isCollection(c.title) && !isCollection(title))
        && !(isAboutBook(c.title) && !isAboutBook(title))
        && (!title || volumeOf(c.title) === volumeOf(title))
      );
      if (safeCands.length === 1) {
        const hit = safeCands[0];
        return { title: hit.title, author: Array.isArray(hit.author) ? (hit.author[0] || '').trim() : String(hit.author || '').trim(), via: 'isbn' };
      }
    } catch (e) { if (e?.code === 'offline') sawOffline = true; }
  }

  // (2) Apple Books + Open Library together (limit 12 each); use country=in as well as us for non-Latin scripts
  if (title) {
    const term = [title, author].filter(Boolean).join(' ').trim();
    const apUrls = [`https://itunes.apple.com/search?media=ebook&entity=ebook&limit=12&country=us&term=${encodeURIComponent(term)}`];
    if (hasNonLatin(term)) apUrls.push(`https://itunes.apple.com/search?media=ebook&entity=ebook&limit=12&country=in&term=${encodeURIComponent(term)}`);
    const olParams = new URLSearchParams({ title, fields: 'title,author_name,edition_count,cover_i', limit: '12' });
    if (author) olParams.set('author', author);
    const olUrl = `https://openlibrary.org/search.json?${olParams}`;

    const tasks = [
      ...apUrls.map((u) => webJson(u, false).then((j) => mapApCands(j, 'apple'))),
      webJson(olUrl, true).then((j) => mapOlCands(j, 'search')),
    ];
    const settled = await Promise.allSettled(tasks);
    const cands = [];
    for (const s of settled) {
      if (s.status === 'fulfilled') { sawAny = true; cands.push(...s.value); }
      else if (s.reason?.code === 'offline') sawOffline = true;
    }
    const hit = best(cands, want);
    if (hit) {
      const a = Array.isArray(hit.author) ? (hit.author[0] || '').trim() : String(hit.author || '').trim();
      return { title: hit.title, author: a, via: hit.via };
    }
  }

  if (!sawAny && sawOffline) throw { code: 'offline' };
  return null;
}

// "by Benjamin Graham" is an author, "by first-time analysts. When…" is the middle of a sentence
export const nameLike = (s) => s.length <= 70 && s.split(/\s+/).length <= 9 && /^\p{Lu}/u.test(s) && !/\p{L}{3,}[.;:]\s/u.test(s) && s.split(/\s+/).every((w) => /^[\p{Lu}&(]/u.test(w) || /^(and|de|da|di|van|von|der|den|la|le|bin|ibn|al|el|with|of|the)[,.]?$/i.test(w));

function isContentsPage(rows) {
  let tocHits = 0;
  for (const r of rows) {
    const t = String(r.t || '').trim();
    if (CONTENTS_HEAD.test(t)) return true;
    if (TOC_LINE.test(t)) tocHits++;
  }
  return tocHits >= 3;
}

/** Extracts a single clean cover title/author from PDF title pages; skips contents pages and multi-story lists. */
export function guessCoverPdf(rowsPages) {
  for (const rows of rowsPages) {
    if (!rows?.length) continue;
    const good = rows.filter((r) => {
      const t = String(r.t || '').trim();
      return t.length > 1 && t.length < 100 && !JUNK.test(t) && !/^\d+$/.test(t) && !/\bISBN\b/i.test(t) && !/\.\s+[A-Z]/.test(t);
    });
    if (!good.length || isContentsPage(good)) continue;

    const maxS = Math.max(...good.map((r) => r.size || 10));
    const big = [];
    for (let i = 0; i < good.length; i++) {
      const r = good[i];
      if ((r.size || 10) >= maxS * 0.82) big.push({ r, i });
    }
    if (!big.length) continue;

    // Group only the FIRST contiguous vertical title block (avoid joining separate stories/headers far apart)
    const block = [big[0]];
    for (let k = 1; k < big.length && block.length < 3; k++) {
      const prev = block[block.length - 1], cur = big[k];
      const pt = String(prev.r.t || '').trim(), ct = String(cur.r.t || '').trim();
      if (/^by\s+/i.test(ct) || LIST_ITEM.test(ct) || LIST_ITEM.test(pt) || /\s\/\s/.test(ct)) break;
      const idxGap = cur.i - prev.i;
      const hasY = typeof cur.r.y === 'number' && typeof prev.r.y === 'number';
      const yGap = hasY ? Math.abs(cur.r.y - prev.r.y) : 0;
      const maxGap = Math.max(prev.r.size || maxS, cur.r.size || maxS) * 1.9;
      if (hasY ? (yGap > maxGap || idxGap > 1) : idxGap > 1) break;
      block.push(cur);
    }

    // If the cover lists several distinct big blocks (e.g. 3 separate stories at large size), refuse joining them
    const joined = block.map((x) => x.r.t.trim()).join(' ');
    const title = cleanMeta(joined);
    if (!title || CONTENTS_HEAD.test(title) || TOC_LINE.test(title) || /\s\/\s/.test(title)) continue;
    // Refuse if there are >= 3 separate big non-contiguous blocks (classic multi-story anthology cover listing stories)
    let blocks = 1;
    for (let k = 1; k < big.length; k++) {
      const prev = big[k - 1], cur = big[k];
      const ct = String(cur.r.t || '').trim();
      if (/^by\s+/i.test(ct)) continue;
      const hasY = typeof cur.r.y === 'number' && typeof prev.r.y === 'number';
      const gap = hasY ? Math.abs(cur.r.y - prev.r.y) : 0;
      const maxGap = Math.max(prev.r.size || maxS, cur.r.size || maxS) * 1.9;
      if ((hasY && gap > maxGap) || cur.i - prev.i > 1) blocks++;
    }
    if (blocks >= 3 && !isCollection(title)) continue;

    const used = new Set(block.map((x) => x.r));
    const rest = good.filter((r) => !used.has(r));
    const by = rest.find((r) => /^by\s+/i.test(r.t.trim()) && nameLike(r.t.trim().replace(/^by\s+/i, '')));
    const author = by ? cleanMeta(by.t.trim().replace(/^by\s+/i, '')) : '';
    return { title, author };
  }
  return null;
}

// "Notes from Underground, White Nights, The Double" or "A / B": several stories in one title. If one of them is what the
// file is already called, that one is the name; three names are never offered for a book known by one of them.
const storyParts = (title) => String(title || '').split(/\s*(?:\/|;|,\s*(?:and\s+)?(?=[\p{Lu}\d])|\band\s+(?:other|selections)\b)\s*/u).map((s) => s.trim()).filter((s) => titleWords(s).length);
const severalWorks = (title) => storyParts(title).filter((p) => titleWords(p).length > 1).length > 1;
export function oneOf(title, ...called) {
  const parts = storyParts(title);
  if (parts.length < 2) return '';
  const several = severalWorks(title);
  for (const c of called) { const cw = titleWords(String(c || '').replace(/[_+]+/g, ' ')).join(' '); if (!cw) continue; if ((' ' + cw + ' ').includes(' ' + titleWords(title).join(' ') + ' ')) return ''; const hit = parts.find((p) => { const pw = titleWords(p).join(' '); return (pw.split(' ').length > 1 || (several && (cw === pw || cw.startsWith(pw + ' ')))) && (' ' + cw + ' ').includes(' ' + pw + ' '); }); if (hit) return hit; }
  return '';
}

function guessTextHead(text, fn = '') {
  const lines = String(text || '').split(/\n+/).map((l) => l.replace(/^#+\s*/, '').trim()).filter((l) => l.length > 1 && l.length < 140);
  for (let i = 0; i < Math.min(6, lines.length); i++) {
    const t = cleanMeta(lines[i], fn);
    if (!t || CONTENTS_HEAD.test(t) || TOC_LINE.test(t) || LIST_ITEM.test(t) || /^by\s+/i.test(t) || isCollection(t)) continue;
    let author = '';
    const next = lines[i + 1] || '';
    const m = next.match(/^by\s+([^.\n]{2,70}?)(?:\.\s*(?:ISBN|\d)|\.|$)/i);
    if (m && nameLike(m[1].trim())) author = cleanMeta(m[1].trim());
    return { title: t, author };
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

/** Suggests a better { title, author, label, sure, offline } for a book, or null if not a book / already right / unsure. */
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
  const head = guessTextHead(text, fn);
  // Prefer a clean single-work title from the file itself; NEVER use book.title (it may have been wrongly renamed before)
  const metaBad = metaTitle && isCollection(metaTitle);
  const altTitle = cover?.title || head?.title || '';
  let localTitle = (metaTitle && !(metaBad && altTitle && !isCollection(altTitle))) ? metaTitle : altTitle;
  localTitle = oneOf(localTitle, fn, book.title) || localTitle;
  const localAuthor = metaAuthor || cover?.author || head?.author || '';
  const fileScripts = scriptsOf(`${localTitle} ${text.slice(0, 1500)}`);
  const hay = `${metaTitle} ${metaAuthor} ${text}`;

  let hit = null, offline = false;
  if (lookupOn() && (isbns.length || localTitle)) {
    try {
      hit = await queryOnline({ isbns, title: localTitle, author: localAuthor, scripts: fileScripts, hay });
    } catch (e) {
      if (e?.code === 'offline') offline = true;
    }
  }

  const bestTitle = hit?.title || localTitle;
  const bestAuthor = hit?.author || localAuthor;
  // If we have no online match AND no solid metadata (and cover/head might be weak), only suggest if localTitle is clean
  if (!bestTitle) return null;
  if (!hit && (isCollection(bestTitle) || severalWorks(bestTitle)) && !isCollection(book.title)) return null; // a set of books is no name for one book
  const label = formatLabel(bestTitle, bestAuthor);
  if (!label) return null;
  // Already right (same words + author, clean filename)? Suggest nothing.
  if (sameRightName(book.title, bestTitle, bestAuthor) && !isMessy(fn, book.title)) return null;
  if (label.toLowerCase() === (book.title || '').trim().toLowerCase() && !isMessy(fn, book.title)) return null;
  const sure = !!(hit || (metaTitle && metaAuthor && !metaBad));
  return { title: bestTitle, author: bestAuthor, label, sure, offline, source: hit ? hit.via : metaTitle ? 'meta' : 'cover' };
}
