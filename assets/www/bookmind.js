// Book context for Gemini explanations: cleans text, gathers before/after/about/toc/where,
// and finds up to 4 earlier passages sharing the rarest names/words (no spoilers, bounded budget).
const STOP = new Set('a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves one two three also may might must would shall like well even much many still back way make made take took come came see saw know knew get got give gave go went say said think thought time year people day man woman child world life hand part place case week work point home room fact month right study book eye word side kind head house hour game line end member name minute idea thing long first last next new old good great high little own'.split(' '));
const PAGE_NUM = /^[-–—\s]*(?:page\s*)?(?:\d{1,4}|[ivxlcdm]{1,6})(?:\s*(?:of|\/|\|)\s*\d+)?[-–—\s]*$/i;
const FRONT_JUNK = /\b(?:copyright|all rights reserved|isbn|published by|printed in|first published|library of congress|cataloguing|cataloging|acknowledg(?:e)?ments?|dedication|foreword|table of contents|contents|edition)\b/i;
const mindMem = new Map();

export const clip = (s, n) => {
  const t = String(s || '');
  return t.length <= n ? t : t.slice(0, n);
};

// Join words broken by a line-end hyphen, drop soft hyphens, collapse newlines/spaces.
export function cleanText(s) {
  return String(s || '')
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
    .replace(/(\p{L})-[ \t]*[\r\n]+[ \t]*(\p{Ll})/gu, '$1$2')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
}

// Clean a selection string: also heals common PDF/OCR line-break hyphenations.
export function cleanSel(s) {
  return cleanText(s);
}

// Filter running headers/footers and page numbers from PDF raw rows, and join hyphenated lines.
export function cleanRows(raw, repeatKeys) {
  if (!raw?.rows?.length) return cleanText(raw?.text || '');
  const H = raw.H || 800;
  const sizes = raw.rows.map((r) => r.size || 10).sort((a, b) => a - b);
  const body = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 10;
  const key = (t) => t.replace(/\d+/g, '#').toLowerCase().trim();
  const kept = raw.rows.filter((r) => {
    const t = String(r.t || '').trim();
    if (!t) return false;
    const edge = r.y < H * 0.11 || r.y > H * 0.9;
    if (edge && (r.size || 10) < body * 1.25) {
      if (PAGE_NUM.test(t)) return false;
      if (repeatKeys && repeatKeys.has(key(t))) return false;
    }
    return true;
  });
  let out = '', prev = null;
  for (const r of kept) {
    const t = String(r.t || '').replace(/[\u00ad\u200b-\u200d\ufeff]/g, '').trim();
    if (!t) continue;
    if (!out) { out = t; prev = r; continue; }
    const sameCol = !prev?.g || !r.g || prev.g === r.g;
    if (sameCol && /\p{L}-\s*$/u.test(out) && !/[–—-]-$/.test(out) && /^\p{Ll}/u.test(t)) {
      out = out.replace(/-\s*$/, '') + t;
    } else {
      out += ' ' + t;
    }
    prev = r;
  }
  return out.replace(/[ ]{2,}/g, ' ').trim();
}

// Find the sentence containing a short selected word/phrase inside pageText.
export function findSentence(pageText, needle) {
  const hay = cleanText(pageText), n = cleanText(needle);
  if (!hay || !n) return '';
  const low = hay.toLowerCase(), nl = n.toLowerCase(), letter = (c) => /[\p{L}\p{N}]/u.test(c || '');
  let idx = low.indexOf(nl); // the word itself, not a piece of a longer one
  while (idx >= 0 && (letter(low[idx - 1]) || letter(low[idx + nl.length]))) idx = low.indexOf(nl, idx + 1);
  if (idx < 0) idx = low.indexOf(nl);
  if (idx < 0) return '';
  let a = idx;
  while (a > 0 && idx - a < 220) {
    const ch = hay[a - 1];
    if (/[.!?]/.test(ch) && /\s/.test(hay[a] || '')) break;
    a--;
  }
  let z = idx + n.length;
  while (z < hay.length && z - idx < 280) {
    const ch = hay[z];
    z++;
    if (/[.!?]/.test(ch) && (z >= hay.length || /\s/.test(hay[z]))) break;
  }
  return hay.slice(a, z).trim().slice(0, 420);
}

// Read cleaned text for a single page, preferring already-cached/in-memory text.
export async function getPageText(R, p, wantRows = false) {
  const x = R?.x;
  if (!x || p < 1 || p > (R.N || x.N || 0)) return '';
  // EPUB / plain text / article: pages already live in memory.
  if (x.epub && x.P?.[p]) {
    return cleanText(x.P[p].map((b) => b.t || '').join('\n'));
  }
  // Scanned OCR rows already in memory.
  const sc = x.scans?.get?.(p);
  if (sc) return cleanRows({ rows: sc, H: 800, scan: true });
  // Already-computed PDF raw object.
  if (x.rawC?.has?.(p)) {
    const r = await x.rawC.get(p).catch(() => null);
    if (r) return cleanRows(r);
  }
  // When rows are specifically wanted (e.g. current page), use raw() to drop headers/footers cleanly.
  if (wantRows && x.raw) {
    const r = await x.raw(p).catch(() => null);
    if (r) return cleanRows(r);
  }
  // Fast plain-text extraction for PDF scanning (skips geometric row/column layout).
  if (x.textOf) {
    const t = await x.textOf(p).catch(() => '');
    return cleanText(t);
  }
  if (x.raw) {
    const r = await x.raw(p).catch(() => null);
    if (r) return cleanRows(r);
  }
  return '';
}

function isFrontJunk(text) {
  const t = text.trim();
  if (t.length < 140) return true;
  if (FRONT_JUNK.test(t.slice(0, 500)) && t.length < 900) return true;
  // Table-of-contents heuristic: lots of dot leaders or many standalone page numbers.
  const dots = (t.match(/\.{4,}/g) || []).length;
  const nums = (t.match(/(?:\s\d{1,4})(?=\s|$)/g) || []).length;
  const words = (t.match(/\p{L}+/gu) || []).length || 1;
  if (dots >= 3 || (nums >= 6 && nums / words > 0.14)) return true;
  if (/^(?:table of )?contents\b/i.test(t)) return true;
  return false;
}

function pickAbout(pages) {
  const out = [];
  let len = 0;
  for (const raw of pages) {
    const t = cleanText(raw);
    if (isFrontJunk(t)) continue;
    // Take prose-like sentences/chunks up to 1500 chars.
    const piece = t.length > 1500 - len ? t.slice(0, 1500 - len).replace(/\s+\S*$/, '') : t;
    if (piece.length >= 80) {
      out.push(piece);
      len += piece.length + 1;
      if (len >= 1350) break;
    }
  }
  return clip(out.join('\n').trim(), 1500);
}

// Format chapter list with "> " on the present chapter, staying <= 1500 chars.
export function formatToc(items, curPage) {
  if (!Array.isArray(items) || !items.length) return '';
  let cur = -1;
  for (let i = 0; i < items.length; i++) {
    if ((items[i].p || 0) <= curPage) cur = i;
  }
  const lines = items.map((it, i) => (i === cur ? '> ' : '') + String(it.t || '').replace(/[\r\n]+/g, ' ').trim()).filter(Boolean);
  const full = lines.join('\n');
  if (full.length <= 1500) return full;
  // Window around current chapter so the active marker is always included.
  const center = cur >= 0 ? cur : 0;
  let a = center, z = center + 1;
  while (z - a < lines.length) {
    const nextLen = lines.slice(a, z).join('\n').length;
    if (nextLen >= 1450) break;
    if (a > 0 && (z >= lines.length || center - a <= z - center)) a--;
    else if (z < lines.length) z++;
    else break;
  }
  let res = lines.slice(a, z).join('\n');
  if (res.length > 1500) {
    // Fallback: keep current line trimmed.
    res = clip(lines[center] || lines[0], 1500);
  }
  return res;
}

export async function forgetMind(S, id) {
  mindMem.delete(id);
  await S?.dropFile?.('mind:' + id);
}

export async function getMind(R, S, signal, curPage = R?.pos?.p || 1) {
  const id = R?.id;
  if (!id) return { about: '', tocItems: [] };
  if (mindMem.has(id)) return mindMem.get(id);
  const saved = await S?.getFile?.('mind:' + id).catch(() => null);
  if (saved && typeof saved === 'object' && typeof saved.about === 'string' && Array.isArray(saved.tocItems)) {
    mindMem.set(id, saved);
    return saved;
  }
  const b = S?.books?.get?.(id);
  let about = cleanText(b?.desc || b?.description || b?.summary || b?.blurb || b?.about || R.x?.desc || R.x?.description || '');
  about = clip(about, 1500);
  const rawToc = (R.toc?.length ? R.toc : R.x?.toc) || [];
  const tocItems = rawToc.slice(0, 200).map((t) => ({ t: clip(cleanText(t.t || ''), 120), p: t.p || 1 })).filter((t) => t.t);
  if (!about) {
    const samples = [];
    const maxP = Math.min(R.N || 0, 12, curPage); // never from pages not read yet
    for (let p = 1; p <= maxP; p++) {
      if (signal?.aborted) break;
      const t = await getPageText(R, p);
      if (t) samples.push(t);
      if (pickAbout(samples).length >= 1300) break;
    }
    about = pickAbout(samples);
  }
  const val = { about, tocItems };
  if (!signal?.aborted && (about.length >= 1300 || curPage >= 12 || !R.N || curPage >= R.N)) { // else there will be more to know later
    mindMem.set(id, val);
    S?.putFile?.('mind:' + id, val).catch?.(() => {});
  }
  return val;
}

// Extract rare/informative terms (and proper names) from the selection for earlier-page matching.
function queryTerms(text) {
  const clean = cleanText(text);
  const map = new Map();
  const add = (w, nameBonus) => {
    const k = w.toLowerCase();
    if (k.length < 3 || STOP.has(k) || /^\d+$/.test(k)) return;
    const prev = map.get(k);
    if (!prev) map.set(k, { k, re: new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), w: nameBonus, raw: w });
    else if (nameBonus > prev.w) prev.w = nameBonus;
  };
  // Multi-word capitalized names (e.g. "Harbour Master", "John Keynes").
  for (const m of clean.matchAll(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})+)\b/g)) {
    const phrase = m[1].trim();
    const parts = phrase.split(/\s+/).filter((x) => !STOP.has(x.toLowerCase()));
    if (parts.length >= 2) add(phrase, 3.2);
    for (const pt of parts) add(pt, 2.2);
  }
  // Single capitalized words (likely names/places/acronyms).
  for (const m of clean.matchAll(/\b([A-Z][a-z]{2,}|[A-Z]{2,6})\b/g)) {
    const w = m[1];
    if (STOP.has(w.toLowerCase())) continue;
    // Sentence-start words get a slightly smaller bonus than mid-sentence caps.
    const idx = m.index || 0;
    const start = idx === 0 || /[.!?]\s+$/.test(clean.slice(Math.max(0, idx - 4), idx));
    add(w, start ? 1.3 : 2.1);
  }
  // General content words (including Unicode scripts).
  for (const m of clean.matchAll(/[\p{L}]{4,}/gu)) {
    const w = m[0];
    if (STOP.has(w.toLowerCase())) continue;
    add(w, w.length >= 7 ? 1.25 : 1.0);
  }
  return [...map.values()].sort((a, b) => b.w - a.w || b.k.length - a.k.length).slice(0, 24);
}

// Pick up to 400 earlier page numbers (1 .. curPage - 1), prioritizing the beginning and recent pages.
function choosePages(curPage, limit = 400) {
  const max = curPage - 1;
  if (max <= 0) return [];
  if (max <= limit) return Array.from({ length: max }, (_, i) => i + 1);
  const picked = new Set();
  const early = Math.min(120, max);
  for (let p = 1; p <= early; p++) picked.add(p);
  const recent = Math.max(early + 1, max - 79);
  for (let p = recent; p <= max; p++) picked.add(p);
  const rem = limit - picked.size;
  const span = recent - early - 1;
  if (rem > 0 && span > 0) {
    const step = span / rem;
    for (let i = 0; i < rem; i++) picked.add(Math.min(recent - 1, early + 1 + Math.floor(i * step)));
  }
  return [...picked].sort((a, b) => a - b);
}

function makeSnippet(text, terms, pageNum) {
  const prefix = `[page ${pageNum}] `;
  const maxBody = 700 - prefix.length;
  if (text.length <= maxBody) return prefix + text;
  // Find best center position covering the highest-weight query terms.
  const low = text.toLowerCase();
  const hits = [];
  for (const q of terms) {
    let i = low.indexOf(q.k);
    if (i >= 0) hits.push({ i, w: q.w });
  }
  if (!hits.length) return prefix + text.slice(0, maxBody);
  hits.sort((a, b) => a.i - b.i);
  let best = hits[0].i, bestScore = -1;
  for (const h of hits) {
    let sc = 0;
    for (const o of hits) if (o.i >= h.i - 80 && o.i <= h.i + maxBody - 80) sc += o.w;
    if (sc > bestScore) { bestScore = sc; best = h.i; }
  }
  let a = Math.max(0, best - 140);
  if (a > 0) { const sp = text.indexOf(' ', a); if (sp > 0 && sp < best) a = sp + 1; }
  let z = Math.min(text.length, a + maxBody);
  if (z < text.length) { const sp = text.lastIndexOf(' ', z); if (sp > a + 80) z = sp; }
  return clip(prefix + text.slice(a, z).trim(), 700);
}

// Search earlier pages (never >= curPage) within 1.2 s and 400 pages.
export async function findRelated(R, curPage, selText, opts = {}) {
  const { signal, maxMs = 1200, maxPages = 400, maxOut = 4 } = opts;
  const terms = queryTerms(selText);
  if (!terms.length || curPage <= 1) return [];
  const pages = choosePages(curPage, maxPages);
  const t0 = performance.now();
  const df = new Map();
  const cands = [];
  let scanned = 0;
  for (let i = 0; i < pages.length; i++) {
    if (signal?.aborted) break;
    if (performance.now() - t0 >= maxMs) break;
    const p = pages[i];
    const txt = await getPageText(R, p);
    scanned++;
    if (txt && txt.length >= 20) {
      const low = txt.toLowerCase();
      const matched = [];
      for (const q of terms) {
        if (low.includes(q.k) && (q.k.includes(' ') || !/^[a-z]+$/.test(q.k) || q.re.test(txt))) {
          matched.push(q);
          df.set(q.k, (df.get(q.k) || 0) + 1);
        }
      }
      if (matched.length) cands.push({ p, txt, matched });
    }
    // Yield periodically on slower PDFs so page turns and animations stay smooth.
    if (!R.x?.epub && i > 0 && i % 20 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  if (!cands.length || !scanned) return [];
  // Re-score with IDF so rare names/words beat common words.
  for (const c of cands) {
    let sc = 0;
    for (const q of c.matched) {
      const idf = Math.log(1 + scanned / (1 + (df.get(q.k) || 1)));
      sc += idf * q.w;
    }
    c.score = sc;
  }
  const top = cands
    .sort((a, b) => b.score - a.score || a.p - b.p)
    .slice(0, maxOut)
    .sort((a, b) => a.p - b.p);
  return top.map((c) => makeSnippet(c.txt, c.matched, c.p)).filter((s) => s.length <= 700);
}

// Compute before (<=3000, across page border), after (<=1500, same page only).
async function beforeAfter(R, curPage, selText, selRange) {
  const curText = await getPageText(R, curPage, true);
  let beforeSame = '', afterSame = '';
  if (selText) {
    // Try to locate selection inside current page text (normalized).
    const needle = cleanSel(selText);
    const lowCur = curText.toLowerCase();
    const probe = needle.slice(0, 60).toLowerCase();
    let idx = probe ? lowCur.indexOf(probe) : -1;
    if (idx < 0 && selRange?.p === curPage && typeof selRange.o === 'number') {
      idx = Math.max(0, Math.min(curText.length, selRange.o));
    }
    if (idx >= 0) {
      beforeSame = curText.slice(0, idx).trim();
      const endProbe = needle.length > 60 ? needle.slice(-40).toLowerCase() : '';
      let endIdx = endProbe ? lowCur.indexOf(endProbe, idx) : -1;
      if (endIdx >= 0) endIdx += endProbe.length;
      else endIdx = Math.min(curText.length, idx + needle.length);
      afterSame = curText.slice(endIdx).trim();
    }
  }
  let before = beforeSame;
  for (let p = curPage - 1; p >= 1 && before.length < 3000 && curPage - p <= 4; p--) {
    const prev = await getPageText(R, p);
    if (prev) before = prev + (before ? ' ' + before : '');
  }
  if (before.length > 3000) before = before.slice(-3000).replace(/^\S+\s+/, '');
  const after = clip(afterSame, 1500);
  return { before: before.slice(-3000), after, curText };
}

export async function buildContext(R, S, opts = {}) {
  const { selText = '', selRange = null, signal, curPage: forcedPage, onRelated } = opts;
  const curPage = Math.max(1, Math.min(R?.N || 1, forcedPage || selRange?.p || R?.pos?.p || 1));
  const where = clip(`page ${curPage} of ${R?.N || curPage}`, 80);
  const [ba, mind] = await Promise.all([
    beforeAfter(R, curPage, selText, selRange),
    getMind(R, S, signal, curPage),
  ]);
  const toc = formatToc(mind.tocItems, curPage);
  const ctx = {
    before: clip(ba.before, 3000),
    after: clip(ba.after, 1500),
    about: clip(mind.about, 1500),
    toc: clip(toc, 1500),
    where,
    related: [],
    curText: ba.curText,
  };
  if (signal?.aborted) return ctx;
  ctx.related = await findRelated(R, curPage, selText || ba.curText.slice(0, 600), { signal });
  onRelated?.(ctx.related);
  return ctx;
}
