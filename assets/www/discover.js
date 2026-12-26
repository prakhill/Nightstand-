// Discover: search books & research papers, synced Read later wish list, on-device "For you" recommendations, and book ratings.
// Loaded only when the user opens Discover or checks a book's rating. All network calls go through /_web (https only, no cookies).

import { isBook, kindOf } from './kinds.js';

const OL = 'https://openlibrary.org', GB = 'https://www.googleapis.com/books/v1/volumes';
const ARXIV = 'https://export.arxiv.org/api/query', OA = 'https://api.openalex.org/works';
const DAY_MS = 864e5;

let gbCooldownUntil = 0; // back off Google Books after 429 / quota errors
const coverUrls = new Map(); // url -> Promise<blobUrl|null>
const activeBlobs = [];
let ratingTokens = 3, ratingRefillAt = Date.now();

export const safeHttps = (u) => {
  try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; }
};

export const normTitle = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\.(pdf|epub|txt|md)$/i, '').replace(/[^a-z0-9]+/g, ' ').trim();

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
  for (const u of activeBlobs.splice(0)) URL.revokeObjectURL(u);
  coverUrls.clear();
}

async function webGet(url, { max = 400000, lookupOn } = {}) {
  if (lookupOn && !lookupOn()) throw { code: 'disabled' };
  if (navigator.onLine === false) throw { code: 'offline' };
  const safe = safeHttps(url); if (!safe) throw { code: 'badurl' };
  const r = await fetch('/_web?u=' + encodeURIComponent(safe) + '&max=' + max).catch(() => null);
  if (!r) throw { code: 'offline' };
  if (!r.ok) { const e = { code: r.headers.get('X-Err') || 'web', status: r.status }; throw e; }
  return r;
}

async function webJson(url, opts) {
  const r = await webGet(url, opts);
  return r.json();
}

async function loadCoverImg(url, imgEl, lookupOn) {
  const safe = safeHttps(url); if (!safe) return;
  if (lookupOn && !lookupOn()) return;
  if (!coverUrls.has(safe)) {
    coverUrls.set(safe, (async () => {
      try {
        const r = await webGet(safe, { max: 200000, lookupOn });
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
  const u = await coverUrls.get(safe);
  if (u && imgEl.isConnected) imgEl.src = u;
}

/* ---------- Book search: Open Library first, Google Books only to fill missing description/rating ---------- */
function cleanDesc(d) {
  const raw = typeof d === 'string' ? d : (d && typeof d.value === 'string' ? d.value : '');
  return raw.replace(/\s+/g, ' ').trim().slice(0, 1600);
}

function mapOlDoc(d) {
  const title = String(d.title || '').trim();
  const author = Array.isArray(d.author_name) ? String(d.author_name[0] || '').trim() : '';
  const workKey = typeof d.key === 'string' && /^\/works\/OL\w+W$/.test(d.key) ? d.key : '';
  const cover = d.cover_i ? `https://covers.openlibrary.org/b/id/${encodeURIComponent(d.cover_i)}-M.jpg` : '';
  const rating = typeof d.ratings_average === 'number' && d.ratings_average > 0 ? Math.round(d.ratings_average * 10) / 10 : 0;
  const rCount = typeof d.ratings_count === 'number' && d.ratings_count > 0 ? d.ratings_count : 0;
  const subjects = Array.isArray(d.subject) ? d.subject.map((s) => String(s || '').trim()).filter((s) => s && s.length < 48).slice(0, 8) : [];
  const firstSent = Array.isArray(d.first_sentence) ? String(d.first_sentence[0] || '') : (typeof d.first_sentence === 'string' ? d.first_sentence : '');
  const ia = Array.isArray(d.ia) ? d.ia.find((x) => typeof x === 'string' && /^[\w.-]+$/.test(x)) : '';
  const year = typeof d.first_publish_year === 'number' ? d.first_publish_year : 0;
  let freeUrl = '', freeLabel = '';
  if (d.public_scan_b && ia) { freeUrl = `https://archive.org/details/${encodeURIComponent(ia)}`; freeLabel = 'Read free on Internet Archive'; }
  else if (year && year <= 1928) { freeUrl = `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent([title, author].filter(Boolean).join(' '))}`; freeLabel = 'Search free copy on Project Gutenberg'; }
  return {
    id: wishIdFor('book', title, author),
    kind: 'book', title, author, year, cover, workKey,
    pages: typeof d.number_of_pages_median === 'number' ? d.number_of_pages_median : 0,
    rating, rCount, rSrc: rating ? 'Open Library' : '',
    blurb: cleanDesc(firstSent) || (subjects.length ? subjects.slice(0, 4).join(' · ') : ''),
    desc: '', subjects, freeUrl, freeLabel,
  };
}

export async function searchBooks(query, lookupOn, opts = {}) {
  const q = String(query || '').trim(); if (!q) return [];
  const p = new URLSearchParams({
    ...(opts.author ? { author: opts.author } : opts.subject ? { subject: opts.subject } : { q }),
    fields: 'key,title,author_name,first_publish_year,cover_i,ratings_average,ratings_count,subject,ia,public_scan_b,number_of_pages_median,first_sentence',
    limit: String(opts.limit || 14),
  });
  const j = await webJson(`${OL}/search.json?${p}`, { lookupOn, max: 450000 });
  return (j?.docs || []).filter((d) => d?.title).map(mapOlDoc);
}

async function fillFromGoogleBooks(item, lookupOn) {
  if (Date.now() < gbCooldownUntil) return item;
  const q = [item.title, item.author].filter(Boolean).join(' ');
  try {
    const j = await webJson(`${GB}?q=${encodeURIComponent(q)}&maxResults=3`, { lookupOn, max: 200000 });
    const want = normTitle(item.title);
    const hit = (j?.items || []).map((x) => x?.volumeInfo).find((v) => v?.title && (normTitle(v.title).includes(want) || want.includes(normTitle(v.title)))) || j?.items?.[0]?.volumeInfo;
    if (!hit) return item;
    const out = { ...item };
    if (!out.desc && hit.description) out.desc = cleanDesc(hit.description);
    if (!out.rating && typeof hit.averageRating === 'number' && hit.averageRating > 0) {
      out.rating = Math.round(hit.averageRating * 10) / 10;
      out.rCount = typeof hit.ratingsCount === 'number' ? hit.ratingsCount : 0;
      out.rSrc = 'Google Books';
    }
    if (!out.pages && typeof hit.pageCount === 'number' && hit.pageCount > 0) out.pages = hit.pageCount;
    return out;
  } catch (e) {
    if (e?.status === 429 || e?.code === 'site') gbCooldownUntil = Date.now() + 15 * 60 * 1000;
    return item;
  }
}

export async function bookDetails(item, lookupOn) {
  let out = { ...item };
  if (out.workKey && (!out.desc || !out.subjects?.length)) {
    try {
      const w = await webJson(`${OL}${out.workKey}.json`, { lookupOn, max: 250000 });
      if (!out.desc && w?.description) out.desc = cleanDesc(w.description);
      if ((!out.subjects || !out.subjects.length) && Array.isArray(w?.subjects)) {
        out.subjects = w.subjects.map((s) => String(s || '').trim()).filter((s) => s && s.length < 48).slice(0, 10);
      }
    } catch { /* fall through */ }
  }
  if (!out.desc || !out.rating) out = await fillFromGoogleBooks(out, lookupOn);
  return out;
}

/* ---------- Research papers: arXiv + OpenAlex (keyless) ---------- */
export function reconstructAbstract(inv) {
  if (!inv || typeof inv !== 'object') return '';
  const words = [];
  for (const [w, idxs] of Object.entries(inv)) if (Array.isArray(idxs)) for (const i of idxs) words[i] = w;
  return words.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 1800);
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

export async function searchPapers(query, lookupOn, limit = 8) {
  const q = String(query || '').trim(); if (!q) return [];
  const [ax, oa] = await Promise.allSettled([
    webGet(`${ARXIV}?search_query=all:${encodeURIComponent(q)}&max_results=${limit}`, { lookupOn, max: 350000 }).then((r) => r.text()).then(parseArxiv),
    webJson(`${OA}?search=${encodeURIComponent(q)}&per-page=${limit}&select=id,title,publication_year,authorships,cited_by_count,open_access,abstract_inverted_index,primary_location,doi`, { lookupOn, max: 400000 }).then(parseOpenAlex),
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

/* ---------- Own-book rating lookup (rate-limited <= 3/min, books only, respects lookup switch) ---------- */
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
    const p = new URLSearchParams({ title, fields: 'title,author_name,ratings_average,ratings_count', limit: '3' });
    if (author) p.set('author', author);
    const j = await webJson(`${OL}/search.json?${p}`, { lookupOn: ctx.lookupOn, max: 120000 });
    const want = normTitle(title);
    const hit = (j?.docs || []).find((d) => d?.ratings_average > 0 && (normTitle(d.title).includes(want) || want.includes(normTitle(d.title))));
    if (hit) {
      const val = { v: Math.round(hit.ratings_average * 10) / 10, n: hit.ratings_count || 0, src: 'Open Library' };
      ctx.Cloud.setRating(id, val);
      ctx.refreshLib?.();
      return val;
    }
    const gb = await fillFromGoogleBooks({ title, author, rating: 0, rCount: 0, rSrc: '', desc: 'x' }, ctx.lookupOn);
    if (gb.rating > 0) {
      const val = { v: gb.rating, n: gb.rCount || 0, src: 'Google Books' };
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
  const sp = splitTitleAuthor(book.title), bt = normTitle(sp.title), full = normTitle(`${book.title} ${book.drive?.title || ''}`);
  if (!bt) return false;
  let removed = false;
  for (const [id, w] of Object.entries(Cloud.wish())) {
    const wt = normTitle(w.title); if (!wt) continue;
    const titleHit = bt === wt || (wt.length >= 6 && (bt.includes(wt) || wt.includes(bt)));
    if (!titleHit) continue;
    const wa = normTitle(w.author || '').split(' ').filter((x) => x.length >= 3).slice(-1)[0] || '';
    if (wa && sp.author && !normTitle(sp.author).includes(wa)) continue;
    if (wa && !sp.author && full.includes(' ') && !full.includes(wa) && bt !== wt) continue;
    await Cloud.removeWish(id);
    removed = true;
  }
  return removed;
}

/* ---------- UI ---------- */
const fmtRating = (r, n, src) => r ? `★ ${Number(r).toFixed(1)}${n ? ` (${Number(n).toLocaleString()})` : ''}${src ? ` · ${src}` : ''}` : '';

export function openDiscover(ctx, startTab = 'foryou') {
  const { h, sheet, closeSheet, toast, Cloud } = ctx;
  let tab = startTab, query = '', results = [], status = '', runN = 0, youN = 0, detail = null, forYou = null;

  const isSaved = (id) => !!Cloud.wish()[id];
  const toggleWish = async (item) => {
    if (isSaved(item.id)) { await Cloud.removeWish(item.id); toast('Removed from Read later'); }
    else { await Cloud.saveWish(item.id, item); toast('Saved to Read later'); }
    ctx.refreshLib?.(); ctx.syncSoon?.(); render();
  };

  const renderCard = (item, { showReason = false, isWish = false } = {}) => {
    const saved = isSaved(item.id);
    const cov = item.kind === 'book'
      ? h('div', { class: 'd-cov' }, item.cover ? (() => { const im = h('img', { alt: '', decoding: 'async' }); loadCoverImg(item.cover, im, ctx.lookupOn); return im; })() : h('span', {}, item.title.slice(0, 36)))
      : null;
    const meta = [
      item.author,
      item.year ? String(item.year) : '',
      item.kind === 'paper' && item.citations != null ? `${item.citations.toLocaleString()} citations` : '',
      item.kind === 'paper' ? item.src : '',
    ].filter(Boolean).join(' · ');
    const rat = item.rating ? h('div', { class: 'd-rat' }, fmtRating(item.rating, item.rCount, item.rSrc)) : null;
    const blurb = (item.blurb || item.desc) ? h('div', { class: 'd-blurb dim' }, item.blurb || item.desc) : null;
    const why = showReason && item.reason ? h('div', { class: 'd-why' }, item.reason) : null;

    const actions = isWish
      ? h('div', { class: 'wrap', style: 'margin-top:8px' },
          h('button', { class: 'chip', onclick: async (e) => { e.stopPropagation(); await Cloud.removeWish(item.id); toast('Marked as owned'); ctx.refreshLib?.(); ctx.syncSoon?.(); render(); } }, 'I have it'),
          h('button', { class: 'chip', onclick: async (e) => { e.stopPropagation(); await Cloud.removeWish(item.id); ctx.refreshLib?.(); ctx.syncSoon?.(); render(); } }, 'Remove'),
          item.pdfUrl ? h('button', { class: 'chip on', onclick: (e) => { e.stopPropagation(); closeSheet(); ctx.openLink(item.pdfUrl); } }, 'Open the PDF here') : null)
      : h('div', { class: 'wrap', style: 'margin-top:8px' },
          h('button', { class: 'chip' + (saved ? ' on' : ''), onclick: (e) => { e.stopPropagation(); toggleWish(item); } }, saved ? 'In Read later' : 'Read later'),
          showReason ? h('button', { class: 'chip', onclick: (e) => { e.stopPropagation(); Cloud.dismiss(item.id); if (forYou?.items) { forYou.items = forYou.items.filter((x) => x.id !== item.id); try { localStorage.setItem('ns-foryou', JSON.stringify(forYou)); } catch {} } ctx.syncSoon?.(); render(); } }, 'Not for me') : null);

    return h('div', { class: 'd-card' },
      h('button', { class: 'd-open', onclick: () => openDetail(item) }, cov,
        h('div', { class: 'grow' }, why, h('b', { class: 'd-title' }, item.title), meta ? h('div', { class: 'dim', style: 'font-size:14px' }, meta) : null, rat, blurb)),
      actions);
  };

  async function openDetail(item) {
    detail = { ...item, loading: item.kind === 'book' && ctx.lookupOn() && navigator.onLine !== false };
    render();
    if (detail.loading) {
      const full = await bookDetails(item, ctx.lookupOn).catch(() => item);
      if (detail && detail.id === item.id) { detail = { ...full, loading: false }; render(); }
    }
  }

  async function runSearch(q) {
    query = q.trim(); results = []; if (!query) { status = ''; render(); return; }
    if (!ctx.lookupOn()) { status = 'Online lookups are turned off in the Drive sheet.'; render(); return; }
    if (navigator.onLine === false) { status = 'Offline — connect to the internet to search.'; render(); return; }
    const run = ++runN; status = 'Searching…'; render();
    try {
      const list = tab === 'papers' ? await searchPapers(query, ctx.lookupOn) : await searchBooks(query, ctx.lookupOn);
      if (run !== runN) return;
      results = list; status = list.length ? '' : 'Nothing found.';
    } catch (e) {
      if (run !== runN) return;
      status = e?.code === 'disabled' ? 'Online lookups are turned off in the Drive sheet.' : 'Could not reach the catalogue right now. Try again later.';
    }
    render();
  }

  async function loadForYou(force = false) {
    const run = ++youN; // its own count: a search and the recommendations never cancel each other
    if (force) { status = 'Refreshing recommendations…'; render(); }
    const got = await refreshForYou(ctx, force).catch(() => ({ at: 0, items: [] }));
    if (run !== youN) return;
    // Always filter out anything currently owned, in Read later, or dismissed (even from cache)
    const owned = new Set([...ctx.S.books.values()].map((b) => normTitle(splitTitleAuthor(b.title).title)));
    const wIds = new Set(Object.keys(Cloud.wish())), dKeys = new Set(Object.keys(Cloud.dismissed()));
    got.items = (got.items || []).filter((x) => !owned.has(normTitle(x.title)) && !wIds.has(x.id) && !dKeys.has(x.id));
    forYou = got; if (tab === 'foryou' && !detail) { status = ''; render(); } // on another tab nothing moves while you type
  }

  function render() {
    if (detail) {
      const it = detail, saved = isSaved(it.id);
      const cov = it.kind === 'book' && it.cover ? (() => { const im = h('img', { alt: '', style: 'width:96px;border-radius:4px;border:1px solid var(--line);flex:none' }); loadCoverImg(it.cover, im, ctx.lookupOn); return im; })() : null;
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
      document.querySelector('#sheet').classList.add('full');
      return;
    }

    const wishList = Object.values(Cloud.wish()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const offlineMsg = !ctx.lookupOn()
      ? 'Online lookups are turned off in the Drive sheet. Showing your saved lists.'
      : navigator.onLine === false ? 'Offline — showing your saved lists.' : '';

    const seg = h('div', { class: 'seg', style: 'margin-top:14px' },
      ...[['foryou', 'For you'], ['books', 'Books'], ['papers', 'Papers']].map(([k, l]) =>
        h('button', { class: tab === k ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; runN++; results = []; status = ''; render(); if (tab === 'foryou' && !forYou) loadForYou(false); } }, l)));

    let body = [];
    if (tab === 'foryou') {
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
        onkeydown: (e) => { if (e.key === 'Enter') runSearch(inp.value); },
      });
      const goBtn = h('button', { class: 'btn', style: 'margin-top:14px', onclick: () => runSearch(inp.value) }, 'Search');
      body.push(h('div', { class: 'row' }, inp, goBtn));
      if (status) body.push(h('p', { class: 'dim', role: 'status' }, status));
      if (results.length) body.push(h('div', { class: 'cols' }, ...results.map((it) => renderCard(it))));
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
  }

  render();
  if (tab === 'foryou') loadForYou(false);
}
