// Discover: parallel Apple Books + Open Library search, papers, synced Read later, on-device "For you", and ratings.
// Loaded only when the user opens Discover or checks a book's rating. All network calls go through /_web (https only, no cookies).

import { isBook, kindOf } from './kinds.js';
import { best, cleanText, hasNonLatin, norm, sameWork, score, words } from './match.js';

const OL = 'https://openlibrary.org', AP = 'https://itunes.apple.com/search';
const ARXIV = 'https://export.arxiv.org/api/query', OA = 'https://api.openalex.org/works';
const DAY_MS = 864e5, PAGE = 14, REQ_TIMEOUT = 12000, MAX_COVERS = 4, MAX_COVER_CACHE = 120;

const coverUrls = new Map(); // url -> Promise<blobUrl|null>
const activeBlobs = [];
const coverQueue = [];
let coverInFlight = 0, coverObs = null;
let ratingTokens = 3, ratingRefillAt = Date.now();

export const safeHttps = (u) => {
  try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; }
};

export const normTitle = (s) => norm(s);

export function splitTitleAuthor(raw) {
  const s = String(raw || '').replace(/\.(pdf|epub|txt|md)$/i, '').trim();
  const m = s.match(/^(.+?)\s+[-–—]\s+([A-Z][\p{L}.'\s-]{2,50})$/u);
  return m ? { title: m[1].trim(), author: m[2].trim() } : { title: s, author: '' };
}

export const wishIdFor = (kind, title, author) => {
  const s = `${kind}:${normTitle(title)}:${normTitle(author || '')}`;
  let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; }
  return 'w-' + a.toString(36) + b.toString(36);
};

export const goodreadsUrl = (title, author = '') =>
  'https://www.goodreads.com/search?q=' + encodeURIComponent([title, author].filter(Boolean).join(' ').trim());

export function trimCovers() {
  coverObs?.disconnect();
  coverObs = null;
  coverQueue.length = 0;
  for (const u of activeBlobs.splice(0)) URL.revokeObjectURL(u);
  coverUrls.clear();
}

function pumpCovers() {
  while (coverInFlight < MAX_COVERS && coverQueue.length) {
    const job = coverQueue.shift();
    if (!job.img.isConnected) continue;
    coverInFlight++;
    (async () => {
      try {
        if (!coverUrls.has(job.safe)) {
          if (coverUrls.size >= MAX_COVER_CACHE) {
            const oldest = coverUrls.keys().next().value;
            if (oldest) coverUrls.delete(oldest);
          }
          coverUrls.set(job.safe, (async () => {
            try {
              const r = await webGet(job.safe, { max: 200000, lookupOn: job.lookupOn, timeoutMs: 10000 });
              const ct = (r.headers.get('X-Type') || '').split(';')[0].trim().toLowerCase();
              if (!ct.startsWith('image/')) return null;
              const buf = await r.arrayBuffer();
              if (buf.byteLength < 100) return null;
              const u = URL.createObjectURL(new Blob([buf], { type: ct }));
              activeBlobs.push(u);
              return u;
            } catch { return null; }
          })());
        }
        const u = await coverUrls.get(job.safe);
        if (u && job.img.isConnected) job.img.src = u;
      } finally {
        coverInFlight--;
        pumpCovers();
      }
    })();
  }
}

function scheduleCover(url, imgEl, lookupOn, eager = false) {
  const safe = safeHttps(url); if (!safe) return;
  if (lookupOn && !lookupOn()) return;
  if (coverUrls.has(safe)) {
    coverUrls.get(safe).then((u) => { if (u && imgEl.isConnected) imgEl.src = u; });
    return;
  }
  const enqueue = () => {
    if (!imgEl.isConnected) return;
    coverQueue.push({ safe, img: imgEl, lookupOn });
    pumpCovers();
  };
  if (eager || typeof IntersectionObserver !== 'function') { enqueue(); return; }
  if (!coverObs) {
    coverObs = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        coverObs?.unobserve(e.target);
        const fn = e.target._nsLoadCov;
        if (fn) { e.target._nsLoadCov = null; fn(); }
      }
    }, { rootMargin: '250px' });
  }
  imgEl._nsLoadCov = enqueue;
  coverObs.observe(imgEl);
}

async function webGet(url, { max = 450000, lookupOn, signal, timeoutMs = REQ_TIMEOUT } = {}) {
  if (lookupOn && !lookupOn()) throw { code: 'disabled' };
  if (navigator.onLine === false) throw { code: 'offline' };
  if (signal?.aborted) throw { code: 'abort' };
  const safe = safeHttps(url); if (!safe) throw { code: 'badurl' };
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const onAbort = () => ac?.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const tm = ac && timeoutMs > 0 ? setTimeout(() => ac.abort(), timeoutMs) : null;
  try {
    const r = await fetch('/_web?u=' + encodeURIComponent(safe) + '&max=' + max, ac ? { signal: ac.signal } : undefined);
    if (!r.ok) throw { code: r.headers.get('X-Err') || 'web', status: r.status };
    return r;
  } catch (e) {
    if (signal?.aborted) throw { code: 'abort' };
    if (e?.name === 'AbortError') throw { code: 'timeout' };
    if (e?.code) throw e;
    throw { code: 'offline' };
  } finally {
    if (tm) clearTimeout(tm);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function webJson(url, opts) {
  const r = await webGet(url, opts);
  return r.json();
}

/* ---------- Mapping & merging: Apple Books + Open Library (no Google Books) ---------- */
function fallbackBlurb(subjects, year, pages) {
  const parts = [];
  if (subjects?.length) parts.push(subjects.slice(0, 3).join(', '));
  if (year) parts.push(String(year));
  if (pages) parts.push(`${pages} pages`);
  return parts.join(' · ');
}

function shortBlurb(desc, firstSent, subjects, year, pages) {
  const d = cleanText(desc, 260);
  if (d) return d.replace(/\s+/g, ' ');
  const f = cleanText(firstSent, 240);
  if (f) return f.replace(/\s+/g, ' ');
  return fallbackBlurb(subjects, year, pages);
}

function mapOlDoc(d) {
  const title = String(d.title || '').trim();
  const author = Array.isArray(d.author_name) ? d.author_name.filter(Boolean).slice(0, 2).map((a) => String(a).trim()).join(', ') : '';
  const workKey = typeof d.key === 'string' && /^\/works\/OL\w+W$/.test(d.key) ? d.key : '';
  const cover = d.cover_i ? `https://covers.openlibrary.org/b/id/${encodeURIComponent(d.cover_i)}-M.jpg` : '';
  const rating = typeof d.ratings_average === 'number' && d.ratings_average > 0 ? Math.round(d.ratings_average * 10) / 10 : 0;
  const rCount = typeof d.ratings_count === 'number' && d.ratings_count > 0 ? d.ratings_count : 0;
  const subjects = Array.isArray(d.subject) ? d.subject.map((s) => String(s || '').trim()).filter((s) => s && s.length < 48).slice(0, 8) : [];
  const firstSent = Array.isArray(d.first_sentence) ? String(d.first_sentence[0] || '') : (typeof d.first_sentence === 'string' ? d.first_sentence : '');
  const ia = Array.isArray(d.ia) ? d.ia.find((x) => typeof x === 'string' && /^[\w.-]+$/.test(x)) : '';
  const year = typeof d.first_publish_year === 'number' ? d.first_publish_year : 0;
  const pages = typeof d.number_of_pages_median === 'number' ? d.number_of_pages_median : 0;
  let freeUrl = '', freeLabel = '';
  if (d.public_scan_b && ia) { freeUrl = `https://archive.org/details/${encodeURIComponent(ia)}`; freeLabel = 'Read free on Internet Archive'; }
  else if (year && year <= 1928) { freeUrl = `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent([title, author].filter(Boolean).join(' '))}`; freeLabel = 'Search free copy on Project Gutenberg'; }
  return {
    id: wishIdFor('book', title, author),
    kind: 'book', title, author, year, cover, workKey, pages,
    rating, rCount, rSrc: rating ? 'Open Library' : '',
    blurb: shortBlurb('', firstSent, subjects, year, pages),
    desc: '', subjects, freeUrl, freeLabel, src: 'Open Library',
  };
}

function mapAppleItem(it) {
  const title = cleanText(it.trackName, 200);
  const author = cleanText(it.artistName, 120);
  const year = +(String(it.releaseDate || '').slice(0, 4)) || 0;
  const rawArt = String(it.artworkUrl100 || '');
  const cover = /^https:\/\/[\w.-]+\.mzstatic\.com\//.test(rawArt) ? safeHttps(rawArt.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/200x200bb.jpg')) : '';
  const desc = cleanText(it.description, 2400);
  const subjects = Array.isArray(it.genres) ? it.genres.map((g) => cleanText(g, 48)).filter((g) => g && g !== 'Books' && g.length < 48).slice(0, 8) : [];
  const rating = typeof it.averageUserRating === 'number' && it.averageUserRating > 0 ? Math.round(it.averageUserRating * 10) / 10 : 0;
  const rCount = typeof it.userRatingCount === 'number' && it.userRatingCount > 0 ? it.userRatingCount : 0;
  return {
    id: wishIdFor('book', title, author),
    kind: 'book', title, author, year, cover, workKey: '', pages: 0,
    rating, rCount, rSrc: rating ? 'Apple Books' : '',
    blurb: shortBlurb(desc, '', subjects, year, 0),
    desc, subjects, freeUrl: '', freeLabel: '',
    appleId: String(it.trackId || ''), appleUrl: safeHttps(it.trackViewUrl),
    src: 'Apple Books',
  };
}

/** Merges richer fields from `add` into `base` in place without changing `base.id` or `base.title`. */
function mergeBookInto(base, add) {
  let changed = false;
  if (!base.cover && add.cover) { base.cover = add.cover; changed = true; }
  if (add.desc && (!base.desc || add.desc.length > base.desc.length)) {
    base.desc = add.desc;
    const nb = shortBlurb(add.desc, '', base.subjects, base.year, base.pages);
    if (nb && nb !== base.blurb) base.blurb = nb;
    changed = true;
  } else if (add.blurb && (!base.blurb || (base.blurb.length < 48 && add.blurb.length > base.blurb.length))) {
    base.blurb = add.blurb; changed = true;
  }
  if (!base.rating && add.rating) { base.rating = add.rating; base.rCount = add.rCount; base.rSrc = add.rSrc; changed = true; }
  if (!base.year && add.year) { base.year = add.year; changed = true; }
  if (!base.pages && add.pages) { base.pages = add.pages; changed = true; }
  if (!base.workKey && add.workKey) { base.workKey = add.workKey; changed = true; }
  if (!base.freeUrl && add.freeUrl) { base.freeUrl = add.freeUrl; base.freeLabel = add.freeLabel; changed = true; }
  if (!base.appleUrl && add.appleUrl) { base.appleUrl = add.appleUrl; changed = true; }
  if (add.subjects?.length) {
    const have = new Set((base.subjects || []).map((s) => s.toLowerCase()));
    const extra = add.subjects.filter((s) => !have.has(s.toLowerCase()));
    if (extra.length) { base.subjects = [...(base.subjects || []), ...extra].slice(0, 10); changed = true; }
  }
  if (add.src && !String(base.src || '').includes(add.src)) { base.src = [base.src, add.src].filter(Boolean).join(' · '); changed = true; }
  return changed;
}

const OL_FIELDS = 'key,title,author_name,first_publish_year,cover_i,ratings_average,ratings_count,subject,ia,public_scan_b,number_of_pages_median,first_sentence';

async function fetchApple(term, limit, lookupOn, signal) {
  const countries = hasNonLatin(term) ? ['us', 'in'] : ['us'];
  const tasks = countries.map((cc) =>
    webJson(`${AP}?media=ebook&entity=ebook&limit=${limit}&country=${cc}&term=${encodeURIComponent(term)}`, { lookupOn, signal, max: 500000 })
  );
  const settled = await Promise.allSettled(tasks);
  let ok = false, err = null, rawCount = 0;
  const items = [], seen = new Set();
  for (const s of settled) {
    if (s.status === 'fulfilled') {
      ok = true;
      const list = s.value?.results || [];
      if (list.length > rawCount) rawCount = list.length;
      for (const it of list) {
        if (!it?.trackName) continue;
        const key = String(it.trackId || `${it.trackName}|${it.artistName}`);
        if (seen.has(key)) continue;
        seen.add(key);
        const mapped = mapAppleItem(it);
        const dup = items.find((x) => sameWork(x, mapped));
        if (dup) mergeBookInto(dup, mapped);
        else items.push(mapped);
      }
    } else if (s.reason?.code !== 'abort') err = s.reason;
  }
  if (!ok) throw err || { code: 'offline' };
  return { source: 'ap', items, hasMore: rawCount >= limit && limit < 200 };
}

async function fetchOl(query, opts, lookupOn, signal) {
  const limit = opts.limit || PAGE, offset = opts.offset || 0;
  const p = new URLSearchParams({
    ...(opts.author ? { author: opts.author } : opts.subject ? { subject: opts.subject } : { q: query }),
    fields: OL_FIELDS,
    limit: String(limit),
    ...(offset ? { offset: String(offset) } : {}),
  });
  const j = await webJson(`${OL}/search.json?${p}`, { lookupOn, signal, max: 500000 });
  const docs = (j?.docs || []).filter((d) => d?.title);
  const total = typeof j?.numFound === 'number' ? j.numFound : 0;
  return { source: 'ol', items: docs.map(mapOlDoc), hasMore: total > offset + docs.length && docs.length > 0 };
}

function spellingVariant(query) {
  const ws = words(query);
  if (!ws.length) return null;
  const fuzzyOl = ws.map((w) => (w.length >= 4 && !hasNonLatin(w) ? `${w}~` : w)).join(' ');
  const shorter = ws.length >= 2 ? ws.slice(0, -1).join(' ') : '';
  if (fuzzyOl === query && !shorter) return null;
  return { olQ: fuzzyOl !== query ? fuzzyOl : shorter, apQ: shorter || query, label: shorter || query };
}

/**
 * Parallel book search calling Apple Books + Open Library together.
 * Calls onSource as each source finishes so the first result renders immediately.
 */
export async function searchBooksStream(query, lookupOn, { page = 0, limit = PAGE, signal, onSource } = {}) {
  const q = String(query || '').trim(); if (!q) return { ap: null, ol: null };
  const apLimit = Math.min(200, limit * (page + 1));
  const olOffset = page * limit;
  const apP = fetchApple(q, apLimit, lookupOn, signal)
    .then((res) => { onSource?.({ ...res, ok: true }); return { ...res, ok: true }; })
    .catch((err) => { const r = { source: 'ap', items: [], ok: false, err, hasMore: false }; if (err?.code !== 'abort') onSource?.(r); return r; });
  const olP = fetchOl(q, { limit, offset: olOffset }, lookupOn, signal)
    .then((res) => { onSource?.({ ...res, ok: true }); return { ...res, ok: true }; })
    .catch((err) => { const r = { source: 'ol', items: [], ok: false, err, hasMore: false }; if (err?.code !== 'abort') onSource?.(r); return r; });
  const [ap, ol] = await Promise.all([apP, olP]);
  return { ap, ol };
}

/** Returns merged deduplicated results from Apple + Open Library (used by "For you" and callers needing one list). */
export async function searchBooks(query, lookupOn, opts = {}) {
  const q = String(query || '').trim(); if (!q) return [];
  const limit = opts.limit || PAGE;
  if (opts.subject) {
    const r = await fetchOl(q, { subject: opts.subject, limit, offset: opts.offset || 0 }, lookupOn, opts.signal);
    return r.items;
  }
  const term = opts.author ? opts.author : q;
  const out = [];
  const addAll = (items) => {
    for (const it of items) {
      const dup = out.find((x) => sameWork(x, it));
      if (dup) mergeBookInto(dup, it);
      else out.push(it);
    }
  };
  const settled = await Promise.allSettled([
    fetchOl(q, { author: opts.author, limit, offset: opts.offset || 0 }, lookupOn, opts.signal),
    fetchApple(term, limit, lookupOn, opts.signal),
  ]);
  let ok = false, err = null;
  for (const s of settled) {
    if (s.status === 'fulfilled') { ok = true; addAll(s.value.items); }
    else err = s.reason;
  }
  if (!ok && err) throw err;
  return out;
}

export async function bookDetails(item, lookupOn) {
  const out = { ...item };
  if (out.workKey && (!out.desc || !out.subjects?.length)) {
    try {
      const w = await webJson(`${OL}${out.workKey}.json`, { lookupOn, max: 250000 });
      if (!out.desc && w?.description) out.desc = cleanText(w.description, 2400);
      if ((!out.subjects || !out.subjects.length) && Array.isArray(w?.subjects)) {
        out.subjects = w.subjects.map((s) => cleanText(s, 48)).filter((s) => s && s.length < 48).slice(0, 10);
      }
    } catch { /* keep what we have */ }
  }
  return out;
}

/* ---------- Research papers: arXiv + OpenAlex (keyless) ---------- */
export function reconstructAbstract(inv) {
  if (!inv || typeof inv !== 'object') return '';
  const wordsArr = [];
  for (const [w, idxs] of Object.entries(inv)) if (Array.isArray(idxs)) for (const i of idxs) wordsArr[i] = w;
  return wordsArr.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 1800);
}

export function parseArxiv(xmlText) {
  const doc = new DOMParser().parseFromString(String(xmlText || ''), 'application/xml');
  if (doc.querySelector('parsererror')) return [];
  const out = [];
  for (const e of doc.querySelectorAll('entry')) {
    const title = (e.querySelector('title')?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!title) continue;
    const authors = [...e.querySelectorAll('author > name')].map((x) => x.textContent.trim()).filter(Boolean);
    const pub = e.querySelector('published')?.textContent || '';
    const year = +(pub.slice(0, 4)) || 0;
    const desc = (e.querySelector('summary')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 1800);
    const idUrl = (e.querySelector('id')?.textContent || '').trim();
    let pdfUrl = '';
    for (const l of e.querySelectorAll('link')) {
      if (l.getAttribute('title') === 'pdf' || l.getAttribute('type') === 'application/pdf') pdfUrl = safeHttps((l.getAttribute('href') || '').replace(/^http:/i, 'https:'));
    }
    if (!pdfUrl && /arxiv\.org\/abs\//i.test(idUrl)) pdfUrl = safeHttps(idUrl.replace(/^http:/i, 'https:').replace('/abs/', '/pdf/') + '.pdf');
    out.push({
      id: wishIdFor('paper', title, authors[0] || ''),
      kind: 'paper', title, author: authors.slice(0, 4).join(', ') + (authors.length > 4 ? ' et al.' : ''),
      year, citations: null, src: 'arXiv', desc, blurb: desc, pdfUrl,
      webUrl: safeHttps(idUrl.replace(/^http:/i, 'https:')),
    });
  }
  return out;
}

export function parseOpenAlex(json) {
  const out = [];
  for (const w of json?.results || []) {
    const title = String(w?.title || '').replace(/\s+/g, ' ').trim();
    if (!title) continue;
    const authors = (w.authorships || []).map((a) => a?.author?.display_name).filter(Boolean);
    const year = typeof w.publication_year === 'number' ? w.publication_year : 0;
    const citations = typeof w.cited_by_count === 'number' ? w.cited_by_count : null;
    const desc = reconstructAbstract(w.abstract_inverted_index);
    const pdfCand = w.primary_location?.pdf_url || (w.open_access?.is_oa && /\.pdf(\?|$)/i.test(w.open_access?.oa_url || '') ? w.open_access.oa_url : '');
    const pdfUrl = safeHttps(String(pdfCand || '').replace(/^http:/i, 'https:'));
    const webUrl = safeHttps(String(w.doi || w.open_access?.oa_url || '').replace(/^http:/i, 'https:'));
    out.push({
      id: wishIdFor('paper', title, authors[0] || ''),
      kind: 'paper', title, author: authors.slice(0, 4).join(', ') + (authors.length > 4 ? ' et al.' : ''),
      year, citations, src: 'OpenAlex', desc, blurb: desc, pdfUrl, webUrl,
    });
  }
  return out;
}

export async function searchPapers(query, lookupOn, limit = 8, signal) {
  const q = String(query || '').trim(); if (!q) return [];
  const [ax, oa] = await Promise.allSettled([
    webGet(`${ARXIV}?search_query=all:${encodeURIComponent(q)}&max_results=${limit}`, { lookupOn, max: 350000, signal }).then((r) => r.text()).then(parseArxiv),
    webJson(`${OA}?search=${encodeURIComponent(q)}&per-page=${limit}&select=id,title,publication_year,authorships,cited_by_count,open_access,abstract_inverted_index,primary_location,doi`, { lookupOn, max: 400000, signal }).then(parseOpenAlex),
  ]);
  const aList = ax.status === 'fulfilled' ? ax.value : [];
  const oList = oa.status === 'fulfilled' ? oa.value : [];
  if (!aList.length && !oList.length) {
    const err = ax.reason || oa.reason;
    if (err) throw err;
  }
  const byTitle = new Map();
  for (const p of [...aList, ...oList]) {
    const k = normTitle(p.title);
    const cur = byTitle.get(k);
    if (!cur) byTitle.set(k, p);
    else {
      if (cur.citations == null && p.citations != null) cur.citations = p.citations;
      if (!cur.pdfUrl && p.pdfUrl) cur.pdfUrl = p.pdfUrl;
      if (!cur.desc && p.desc) { cur.desc = p.desc; cur.blurb = p.blurb; }
      if (!cur.src.includes(p.src)) cur.src += ' · ' + p.src;
    }
  }
  return [...byTitle.values()].sort((x, y) => (y.citations || 0) - (x.citations || 0) || (y.year || 0) - (x.year || 0));
}

/* ---------- On-device "For you" profile & recommendations ---------- */
export function buildProfile(booksMap, readLog) {
  const mins = {};
  for (const dev of Object.values(readLog || {})) {
    for (const [id, x] of Object.entries(dev || {})) {
      mins[id] = (mins[id] || 0) + (x?.m || 0);
    }
  }
  const now = Date.now(), shelves = new Map(), authors = new Map(), topBooks = [];
  let totalMins = 0, paperWeight = 0;
  for (const [id, b] of booksMap) {
    const m = mins[id] || 0; totalMins += m;
    const fin = !!(b.done || Object.values(readLog || {}).some((dev) => dev?.[id]?.d));
    const age = b.opened ? (now - b.opened) / DAY_MS : 999;
    const w = 1 + Math.log1p(m) * 1.5 + (fin ? 2.5 : 0) + (age < 14 ? 2 : age < 60 ? 1 : 0);
    const k = kindOf(b);
    if (k === 'paper') paperWeight += w;
    else if (k === 'book' && b.shelf) shelves.set(b.shelf, (shelves.get(b.shelf) || 0) + w);
    if (isBook(b)) {
      const sp = splitTitleAuthor(b.title);
      if (sp.author) authors.set(sp.author, { w: (authors.get(sp.author)?.w || 0) + w, title: sp.title });
      topBooks.push({ id, title: sp.title, author: sp.author, shelf: b.shelf || '', w });
    }
  }
  topBooks.sort((a, b) => b.w - a.w);
  const topShelves = [...shelves.entries()].sort((a, b) => b[1] - a[1]).map(([s, w]) => ({ s, w }));
  const topAuthors = [...authors.entries()].sort((a, b) => b[1].w - a[1].w).map(([a, x]) => ({ a, w: x.w, title: x.title }));
  return { topShelves, topAuthors, topBooks, totalMins, paperWeight, starter: topShelves.length === 0 && totalMins < 10 };
}

export function pickRecommendations(buckets, { ownedTitles, wishIds, dismissedKeys, limit = 14 }) {
  const out = [], seenTitles = new Set(ownedTitles || []), seenIds = new Set(wishIds || []), perAuthor = new Map();
  let progressed = true;
  while (out.length < limit && progressed) {
    progressed = false;
    for (const bk of buckets) {
      while (bk.items.length) {
        const it = bk.items.shift();
        const nt = normTitle(it.title);
        if (!nt || seenTitles.has(nt) || seenIds.has(it.id) || dismissedKeys?.has(it.id) || dismissedKeys?.has(nt)) continue;
        if (out.some((x) => sameWork(x, it))) continue;
        const ak = normTitle(it.author || '').split(' ').slice(-1)[0] || '';
        if (ak && (perAuthor.get(ak) || 0) >= 2) continue;
        seenTitles.add(nt); seenIds.add(it.id);
        if (ak) perAuthor.set(ak, (perAuthor.get(ak) || 0) + 1);
        out.push({ ...it, reason: bk.reason });
        progressed = true;
        break;
      }
      if (out.length >= limit) break;
    }
  }
  return out;
}

const STARTER_SEEDS = [
  { kind: 'book', q: 'value investing finance', reason: 'A good place to start' },
  { kind: 'book', q: 'stoic philosophy meditations', reason: 'A good place to start' },
  { kind: 'book', q: 'decision making psychology', reason: 'A good place to start' },
  { kind: 'paper', q: 'attention transformer language model', reason: 'A good paper to start with' },
];

export async function refreshForYou(ctx, force = false) {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem('ns-foryou') || 'null'); } catch {}
  if (!force && cached?.at && Date.now() - cached.at < DAY_MS && cached.items?.length) return cached;
  if (!ctx.lookupOn() || navigator.onLine === false) return cached || { at: 0, items: [] };

  const prof = buildProfile(ctx.S.books, ctx.Cloud.readLog());
  const seeds = [];
  if (prof.starter) {
    seeds.push(...STARTER_SEEDS);
  } else {
    for (const a of prof.topAuthors.slice(0, 2)) seeds.push({ kind: 'book', author: a.a, reason: `Because you read ${a.title}` });
    for (const s of prof.topShelves.slice(0, 3)) {
      const ex = prof.topBooks.find((b) => b.shelf === s.s);
      seeds.push({ kind: 'book', subject: s.s.toLowerCase(), reason: ex ? `Because you read ${ex.title}` : `Because you read ${s.s}` });
    }
    if (prof.paperWeight > 0 || prof.topShelves.some((x) => /^(Finance|Economics|Science|Technology|Maths|Medicine)$/.test(x.s))) {
      const topic = prof.topShelves[0]?.s || 'finance';
      seeds.push({ kind: 'paper', q: topic, reason: `Papers in ${topic}` });
    }
  }

  const buckets = [];
  for (const s of seeds.slice(0, 5)) {
    try {
      const items = s.kind === 'paper'
        ? await searchPapers(s.q, ctx.lookupOn, 5)
        : await searchBooks(s.q || s.author || s.subject, ctx.lookupOn, { author: s.author, subject: s.subject, limit: 8 });
      if (items.length) buckets.push({ reason: s.reason, items });
    } catch { /* keep going with other seeds */ }
  }
  const ownedTitles = new Set([...ctx.S.books.values()].map((b) => normTitle(splitTitleAuthor(b.title).title)));
  const wishIds = new Set(Object.keys(ctx.Cloud.wish()));
  const dismissedKeys = new Set(Object.keys(ctx.Cloud.dismissed()));
  const picked = pickRecommendations(buckets, { ownedTitles, wishIds, dismissedKeys, limit: 14 });
  const res = { at: Date.now(), items: picked };
  try { localStorage.setItem('ns-foryou', JSON.stringify(res)); } catch {}
  return res;
}

/* ---------- Own-book rating lookup (rate-limited <= 3/min, books only, Open Library + match.js, no Google Books) ---------- */
export async function lookupRating(id, book, ctx) {
  if (!isBook(book)) return null;
  const cur = ctx.Cloud.ratings()[id];
  if (cur && Date.now() - (cur.at || 0) < 30 * DAY_MS) return cur.none ? null : cur;
  if (!ctx.lookupOn() || navigator.onLine === false) return null;

  const now = Date.now(), gained = Math.floor((now - ratingRefillAt) / 20000);
  if (gained > 0) { ratingTokens = Math.min(3, ratingTokens + gained); ratingRefillAt = now; }
  if (ratingTokens <= 0) return null;
  ratingTokens--;

  const { title, author } = splitTitleAuthor(book.title);
  if (!title || title.length < 2) return null;
  try {
    const p = new URLSearchParams({ title, fields: 'title,author_name,ratings_average,ratings_count,edition_count', limit: '12' });
    if (author) p.set('author', author);
    const j = await webJson(`${OL}/search.json?${p}`, { lookupOn: ctx.lookupOn, max: 160000 });
    const cands = (j?.docs || [])
      .filter((d) => d?.title && typeof d.ratings_average === 'number' && d.ratings_average > 0)
      .map((d) => ({ title: d.title, author: d.author_name || [], editionCount: d.edition_count || 0, v: d.ratings_average, n: d.ratings_count || 0 }));
    const hit = best(cands, { title, author });
    if (hit) {
      const val = { v: Math.round(hit.v * 10) / 10, n: hit.n, src: 'Open Library' };
      ctx.Cloud.setRating(id, val);
      ctx.refreshLib?.();
      return val;
    }
    ctx.Cloud.setRating(id, { none: 1 });
    return null;
  } catch { return null; }
}

/* ---------- Auto-remove from Read later when a matching book is imported ---------- */
export async function matchWishOnImport(book, Cloud) {
  if (!book?.title) return false;
  const sp = splitTitleAuthor(book.title);
  if (!sp.title) return false;
  let removed = false;
  for (const [id, w] of Object.entries(Cloud.wish())) {
    if (!w?.title) continue;
    const hit = score({ title: sp.title, author: sp.author }, { title: w.title, author: w.author || '' }) > 0
      || sameWork({ kind: 'book', title: sp.title, author: sp.author }, { kind: 'book', title: w.title, author: w.author || '' });
    if (!hit) continue;
    await Cloud.removeWish(id);
    removed = true;
  }
  return removed;
}

/* ---------- UI ---------- */
const fmtRating = (r, n, src) => r ? `★ ${Number(r).toFixed(1)}${n ? ` (${Number(n).toLocaleString()})` : ''}${src ? ` · ${src}` : ''}` : '';
const metaLine = (item) => [
  item.author,
  item.year ? String(item.year) : '',
  item.kind === 'paper' && item.citations != null ? `${item.citations.toLocaleString()} citations` : '',
  item.kind === 'paper' ? item.src : '',
].filter(Boolean).join(' · ');

export function openDiscover(ctx, startTab = 'foryou', startQuery = '') {
  const { h, sheet, closeSheet, toast, Cloud } = ctx;
  const initQ = String(startQuery || '').trim();
  let tab = initQ ? (startTab === 'papers' ? 'papers' : 'books') : startTab;
  let query = initQ, results = [], status = '', hint = '', runN = 0, youN = 0, detail = null, forYou = null;
  let page = 0, apHasMore = false, olHasMore = false, loadingMore = false, curAbort = null, partialFail = false;
  let searchRefs = null; // { listEl, statusEl, hintEl, moreWrap, retryWrap, noteEl, cardMap }

  const cancelSearch = () => {
    runN++;
    if (curAbort) { try { curAbort.abort(); } catch {} curAbort = null; }
    loadingMore = false;
  };
  const isSaved = (id) => !!Cloud.wish()[id];
  const toggleWish = async (item) => {
    if (isSaved(item.id)) { await Cloud.removeWish(item.id); toast('Removed from Read later'); }
    else { await Cloud.saveWish(item.id, item); toast('Saved to Read later'); }
    ctx.refreshLib?.(); ctx.syncSoon?.();
    if (detail || !searchRefs) render();
    else {
      const ref = searchRefs.cardMap.get(item.id);
      if (ref) patchCardWish(ref, item);
      // update Read later count smoothly only on tab render
    }
  };

  const patchCardWish = (ref, item) => {
    const saved = isSaved(item.id);
    ref.wishBtn.classList.toggle('on', saved);
    ref.wishBtn.textContent = saved ? 'In Read later' : 'Read later';
  };

  const patchCardData = (ref, item) => {
    if (item.cover && !ref.hasCov && ref.covWrap) {
      const im = h('img', { alt: '', decoding: 'async' });
      scheduleCover(item.cover, im, ctx.lookupOn, false);
      ref.covWrap.replaceChildren(im);
      ref.hasCov = true;
    }
    const meta = metaLine(item);
    ref.metaEl.textContent = meta;
    ref.metaEl.hidden = !meta;
    const ratTxt = item.rating ? fmtRating(item.rating, item.rCount, item.rSrc) : '';
    ref.ratEl.textContent = ratTxt;
    ref.ratEl.hidden = !ratTxt;
    const bTxt = item.blurb || item.desc || '';
    ref.blurbEl.textContent = bTxt;
    ref.blurbEl.hidden = !bTxt;
  };

  const renderCard = (item, { showReason = false, isWish = false, recordRef = false } = {}) => {
    const saved = isSaved(item.id);
    let covWrap = null, hasCov = false;
    if (item.kind === 'book') {
      if (item.cover) {
        const im = h('img', { alt: '', decoding: 'async' });
        scheduleCover(item.cover, im, ctx.lookupOn, isWish);
        covWrap = h('div', { class: 'd-cov' }, im);
        hasCov = true;
      } else {
        covWrap = h('div', { class: 'd-cov' }, h('span', {}, item.title.slice(0, 36)));
      }
    }
    const meta = metaLine(item);
    const metaEl = h('div', { class: 'dim', style: 'font-size:14px', hidden: !meta }, meta);
    const ratTxt = item.rating ? fmtRating(item.rating, item.rCount, item.rSrc) : '';
    const ratEl = h('div', { class: 'd-rat', hidden: !ratTxt }, ratTxt);
    const bTxt = item.blurb || item.desc || '';
    const blurbEl = h('div', { class: 'd-blurb dim', hidden: !bTxt }, bTxt);
    const why = showReason && item.reason ? h('div', { class: 'd-why' }, item.reason) : null;

    let wishBtn = null;
    const actions = isWish
      ? h('div', { class: 'wrap', style: 'margin-top:8px' },
          h('button', { class: 'chip', onclick: async (e) => { e.stopPropagation(); await Cloud.removeWish(item.id); toast('Marked as owned'); ctx.refreshLib?.(); ctx.syncSoon?.(); render(); } }, 'I have it'),
          h('button', { class: 'chip', onclick: async (e) => { e.stopPropagation(); await Cloud.removeWish(item.id); ctx.refreshLib?.(); ctx.syncSoon?.(); render(); } }, 'Remove'),
          item.pdfUrl ? h('button', { class: 'chip on', onclick: (e) => { e.stopPropagation(); closeSheet(); ctx.openLink(item.pdfUrl); } }, 'Open the PDF here') : null)
      : (() => {
          wishBtn = h('button', { class: 'chip' + (saved ? ' on' : ''), onclick: (e) => { e.stopPropagation(); toggleWish(item); } }, saved ? 'In Read later' : 'Read later');
          return h('div', { class: 'wrap', style: 'margin-top:8px' },
            wishBtn,
            showReason ? h('button', { class: 'chip', onclick: (e) => { e.stopPropagation(); Cloud.dismiss(item.id); if (forYou?.items) { forYou.items = forYou.items.filter((x) => x.id !== item.id); try { localStorage.setItem('ns-foryou', JSON.stringify(forYou)); } catch {} } ctx.syncSoon?.(); render(); } }, 'Not for me') : null);
        })();

    const el = h('div', { class: 'd-card' },
      h('button', { class: 'd-open', onclick: () => openDetail(item) }, covWrap,
        h('div', { class: 'grow' }, why, h('b', { class: 'd-title' }, item.title), metaEl, ratEl, blurbEl)),
      actions);
    if (recordRef && searchRefs) searchRefs.cardMap.set(item.id, { el, covWrap, hasCov, metaEl, ratEl, blurbEl, wishBtn });
    return el;
  };

  function syncSearchChrome() {
    if (!searchRefs || !searchRefs.statusEl.isConnected) return;
    searchRefs.hintEl.textContent = hint;
    searchRefs.hintEl.hidden = !hint;
    searchRefs.statusEl.textContent = status;
    searchRefs.statusEl.hidden = !status;
    if (partialFail && results.length) {
      searchRefs.noteEl.replaceChildren(
        h('span', { class: 'dim', style: 'font-size:14px' }, 'Some results could not be reached. '),
        h('button', { class: 'chip', onclick: () => runSearch(query, false) }, 'Try again'),
      );
      searchRefs.noteEl.hidden = false;
    } else {
      searchRefs.noteEl.replaceChildren();
      searchRefs.noteEl.hidden = true;
    }
    if (!results.length && /could not reach/i.test(status)) {
      searchRefs.retryWrap.replaceChildren(h('button', { class: 'btn q', style: 'margin-top:8px', onclick: () => runSearch(query, false) }, 'Try again'));
      searchRefs.retryWrap.hidden = false;
    } else {
      searchRefs.retryWrap.replaceChildren();
      searchRefs.retryWrap.hidden = true;
    }
    if (tab === 'books' && results.length && (apHasMore || olHasMore)) {
      const mb = h('button', { class: 'btn q', style: 'width:100%;margin-top:14px', disabled: loadingMore, onclick: () => runSearch(query, true) }, loadingMore ? 'Loading more…' : 'Show more');
      searchRefs.moreWrap.replaceChildren(mb);
      searchRefs.moreWrap.hidden = false;
    } else {
      searchRefs.moreWrap.replaceChildren();
      searchRefs.moreWrap.hidden = true;
    }
  }

  function mergeIncoming(items, recordRef) {
    let added = 0;
    for (const it of items) {
      const dup = results.find((x) => sameWork(x, it));
      if (dup) {
        if (mergeBookInto(dup, it) && searchRefs) {
          const ref = searchRefs.cardMap.get(dup.id);
          if (ref) patchCardData(ref, dup);
        }
        continue;
      }
      results.push(it);
      added++;
      if (recordRef && searchRefs && searchRefs.listEl.isConnected) {
        searchRefs.listEl.append(renderCard(it, { recordRef: true }));
      }
    }
    return added;
  }

  async function openDetail(item) {
    detail = { ...item, loading: item.kind === 'book' && !!item.workKey && !item.desc && ctx.lookupOn() && navigator.onLine !== false };
    render();
    if (detail.loading) {
      const full = await bookDetails(item, ctx.lookupOn).catch(() => item);
      if (detail && detail.id === item.id) { detail = { ...full, loading: false }; render(); }
    }
  }

  async function runSearch(q, more = false) {
    const cleanQ = String(q || '').trim();
    if (!more) {
      cancelSearch();
      query = cleanQ; results = []; page = 0; hint = ''; apHasMore = false; olHasMore = false; partialFail = false;
      if (searchRefs?.listEl.isConnected) { searchRefs.listEl.replaceChildren(); searchRefs.cardMap.clear(); }
    } else {
      if (loadingMore || !cleanQ) return;
      page++;
    }
    if (!query) { status = ''; syncSearchChrome(); return; }
    if (!ctx.lookupOn()) { status = 'Online lookups are turned off in the Drive sheet.'; syncSearchChrome(); return; }
    if (navigator.onLine === false) { status = 'Offline — connect to the internet to search.'; syncSearchChrome(); return; }

    const run = more ? runN : ++runN;
    if (!more) curAbort = typeof AbortController === 'function' ? new AbortController() : null;
    const signal = curAbort?.signal;
    if (more) loadingMore = true;
    else status = 'Searching…';
    if (!searchRefs?.listEl.isConnected) render();
    else syncSearchChrome();

    if (tab === 'papers') {
      try {
        const list = await searchPapers(query, ctx.lookupOn, 8, signal);
        if (run !== runN) return;
        results = list;
        status = list.length ? '' : 'Nothing found.';
        if (searchRefs?.listEl.isConnected) {
          searchRefs.listEl.replaceChildren(...results.map((it) => renderCard(it, { recordRef: true })));
          syncSearchChrome();
        } else render();
      } catch (e) {
        if (run !== runN || e?.code === 'abort') return;
        status = e?.code === 'disabled' ? 'Online lookups are turned off in the Drive sheet.' : 'Could not reach the catalogue right now.';
        syncSearchChrome();
      }
      return;
    }

    // Books tab: Apple + Open Library in parallel, streaming first answer immediately
    const prevCount = results.length;
    let doneCount = 0;
    const res = await searchBooksStream(query, ctx.lookupOn, {
      page, limit: PAGE, signal,
      onSource: (batch) => {
        if (run !== runN || !batch) return;
        doneCount++;
        if (batch.ok) {
          if (batch.source === 'ap') apHasMore = batch.hasMore;
          if (batch.source === 'ol') olHasMore = batch.hasMore;
          mergeIncoming(batch.items, true);
          if (results.length && doneCount < 2) status = `Checking ${batch.source === 'ap' ? 'Open Library' : 'Apple Books'}…`;
          else if (results.length) status = '';
        } else {
          partialFail = true;
        }
        syncSearchChrome();
      },
    });
    if (run !== runN) return;
    loadingMore = false;
    const bothOk = res.ap?.ok && res.ol?.ok;
    const anyOk = res.ap?.ok || res.ol?.ok;
    const anyFail = !res.ap?.ok || !res.ol?.ok;
    partialFail = !!(results.length && anyFail);

    if (more) {
      if (results.length === prevCount && bothOk) { apHasMore = false; olHasMore = false; }
      status = '';
      syncSearchChrome();
      return;
    }

    if (results.length) {
      status = '';
      syncSearchChrome();
      return;
    }

    if (!anyOk) {
      status = 'Could not reach the catalogue right now.';
      syncSearchChrome();
      return;
    }

    // Both answered with nothing (or one answered empty & one failed): if BOTH answered empty, try spelling help once
    if (bothOk) {
      const sv = spellingVariant(query);
      if (sv) {
        status = 'Checking close spellings…';
        syncSearchChrome();
        const [rAp, rOl] = await Promise.allSettled([
          fetchApple(sv.apQ, PAGE, ctx.lookupOn, signal),
          fetchOl(sv.olQ, { limit: PAGE, offset: 0 }, ctx.lookupOn, signal),
        ]);
        if (run !== runN) return;
        const found = [];
        if (rAp.status === 'fulfilled') found.push(...rAp.value.items);
        if (rOl.status === 'fulfilled') found.push(...rOl.value.items);
        if (found.length) {
          const bestHit = found[0];
          hint = `Showing results for “${bestHit?.title && sv.olQ.includes('~') ? bestHit.title : sv.label}”`;
          mergeIncoming(found, true);
          apHasMore = false; olHasMore = false;
          status = '';
          syncSearchChrome();
          return;
        }
      }
      status = 'Nothing found.';
    } else {
      status = 'Could not reach the catalogue right now.';
    }
    syncSearchChrome();
  }

  async function loadForYou(force = false) {
    const run = ++youN;
    if (force) { status = 'Refreshing recommendations…'; render(); }
    const got = await refreshForYou(ctx, force).catch(() => ({ at: 0, items: [] }));
    if (run !== youN) return;
    const owned = new Set([...ctx.S.books.values()].map((b) => normTitle(splitTitleAuthor(b.title).title)));
    const wIds = new Set(Object.keys(Cloud.wish())), dKeys = new Set(Object.keys(Cloud.dismissed()));
    got.items = (got.items || []).filter((x) => !owned.has(normTitle(x.title)) && !wIds.has(x.id) && !dKeys.has(x.id));
    forYou = got; if (tab === 'foryou' && !detail) { status = ''; render(); }
  }

  function render() {
    if (detail) {
      searchRefs = null;
      const it = detail, saved = isSaved(it.id);
      const cov = it.kind === 'book' && it.cover ? (() => { const im = h('img', { alt: '', style: 'width:96px;border-radius:4px;border:1px solid var(--line);flex:none' }); scheduleCover(it.cover, im, ctx.lookupOn, true); return im; })() : null;
      const meta = [it.author, it.year ? String(it.year) : '', it.pages ? `${it.pages} pages` : '', it.citations != null ? `${it.citations.toLocaleString()} citations` : '', it.src || ''].filter(Boolean).join(' · ');
      const freeBtn = it.freeUrl && safeHttps(it.freeUrl) ? h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => ctx.openExternal(it.freeUrl) }, it.freeLabel || 'Open legal free copy') : null;
      const pdfBtn = it.kind === 'paper' && it.pdfUrl && safeHttps(it.pdfUrl) ? h('button', { class: 'btn', style: 'width:100%;margin-top:10px', onclick: () => { closeSheet(); ctx.openLink(it.pdfUrl); } }, 'Open the PDF here') : null;
      const grBtn = it.kind === 'book' ? h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: () => ctx.openExternal(goodreadsUrl(it.title, it.author)) }, 'See on Goodreads') : null;
      sheet('Details',
        h('button', { class: 'chip', style: 'margin-top:10px', onclick: () => { detail = null; render(); } }, '← Back'),
        h('div', { class: 'row', style: 'align-items:flex-start;margin-top:14px;gap:14px' }, cov,
          h('div', { class: 'grow' },
            h('h3', { style: 'margin:0;font:650 20px/1.25 Literata,serif' }, it.title),
            meta ? h('p', { class: 'dim', style: 'margin:4px 0 0' }, meta) : null,
            it.rating ? h('p', { style: 'margin:6px 0 0;font-weight:700' }, fmtRating(it.rating, it.rCount, it.rSrc)) : null)),
        it.loading ? h('p', { class: 'dim', style: 'margin-top:12px' }, 'Loading description…') : null,
        (it.desc || it.blurb) ? h('p', { style: 'margin-top:14px;white-space:pre-wrap' }, it.desc || it.blurb) : null,
        it.subjects?.length ? h('div', { class: 'wrap', style: 'margin-top:12px' }, ...it.subjects.slice(0, 10).map((s) => h('span', { class: 'd-tag' }, s))) : null,
        pdfBtn,
        h('button', { class: saved ? 'btn q' : 'btn', style: 'width:100%;margin-top:12px', onclick: () => toggleWish(it) }, saved ? 'Remove from Read later' : 'Read later'),
        saved ? h('button', { class: 'btn q', style: 'width:100%;margin-top:10px', onclick: async () => { await Cloud.removeWish(it.id); toast('Marked as owned'); ctx.refreshLib?.(); ctx.syncSoon?.(); detail = null; render(); } }, 'I have it') : null,
        freeBtn, grBtn);
      ctx.setBack?.(() => { detail = null; render(); });
      document.querySelector('#sheet').classList.add('full');
      return;
    }

    const wishList = Object.values(Cloud.wish()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const offlineMsg = !ctx.lookupOn()
      ? 'Online lookups are turned off in the Drive sheet. Showing your saved lists.'
      : navigator.onLine === false ? 'Offline — showing your saved lists.' : '';

    const seg = h('div', { class: 'seg', style: 'margin-top:14px' },
      ...[['foryou', 'For you'], ['books', 'Books'], ['papers', 'Papers']].map(([k, l]) =>
        h('button', { class: tab === k ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; cancelSearch(); results = []; status = ''; hint = ''; partialFail = false; apHasMore = false; olHasMore = false; render(); if (tab === 'foryou' && !forYou) loadForYou(false); } }, l)));

    let body = [];
    if (tab === 'foryou') {
      searchRefs = null;
      const refBtn = ctx.lookupOn() && navigator.onLine !== false ? h('button', { class: 'chip', onclick: () => loadForYou(true) }, 'Refresh') : null;
      body.push(h('div', { class: 'row', style: 'margin-top:14px;justify-content:space-between' }, h('span', { class: 'dim' }, forYou?.items?.length ? 'Based on what you read on this device' : ''), refBtn));
      if (status) body.push(h('p', { class: 'dim', role: 'status' }, status));
      else if (forYou?.items?.length) body.push(h('div', { class: 'cols' }, ...forYou.items.map((it) => renderCard(it, { showReason: true }))));
      else body.push(h('p', { class: 'dim' }, offlineMsg || 'No recommendations yet. Tap Refresh when online.'));
    } else {
      const inp = h('input', {
        type: 'search', value: query, enterKeyHint: 'search',
        placeholder: tab === 'papers' ? 'Search research papers (arXiv, OpenAlex)' : 'Title, author or subject',
        'aria-label': tab === 'papers' ? 'Search research papers' : 'Search books online',
        style: 'margin-top:14px',
        oninput: () => { query = inp.value; },
        onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(inp.value, false); } },
      });
      const goBtn = h('button', { class: 'btn', style: 'margin-top:14px', onclick: () => runSearch(inp.value, false) }, 'Search');
      const hintEl = h('p', { class: 'dim', style: 'margin:10px 0 0;font-weight:600', hidden: !hint }, hint);
      const statusEl = h('p', { class: 'dim', role: 'status', style: 'margin:10px 0 0', hidden: !status }, status);
      const retryWrap = h('div', { hidden: true });
      const noteEl = h('div', { class: 'row', style: 'margin:8px 0 0;flex-wrap:wrap', hidden: true });
      const listEl = h('div', { class: 'cols' });
      const moreWrap = h('div', { hidden: true });
      searchRefs = { listEl, statusEl, hintEl, moreWrap, retryWrap, noteEl, cardMap: new Map() };
      for (const it of results) listEl.append(renderCard(it, { recordRef: true }));
      body.push(h('div', { class: 'row' }, inp, goBtn), hintEl, statusEl, retryWrap, listEl, noteEl, moreWrap);
    }

    const wishSection = wishList.length ? [
      h('div', { class: 'lab' }, `Read later (${wishList.length})`),
      h('div', { class: 'cols' }, ...wishList.map((it) => renderCard(it, { isWish: true }))),
    ] : [];

    sheet('Discover',
      offlineMsg ? h('p', { class: 'dim', style: 'margin:10px 0 0' }, offlineMsg) : null,
      ...wishSection,
      seg,
      ...body);
    document.querySelector('#sheet').classList.add('full');
    if (searchRefs) syncSearchChrome();
  }

  render();
  if (initQ) runSearch(initQ, false);
  else if (tab === 'foryou') loadForYou(false);
}
