// One question over every book: the words of each book are read once, kept on this device only, and searched here. Only the few best passages go to Gemini.
import { S } from './store.js';
const STOP = new Set('a an the is are was were be been do does did have has had will would can could should may might what which who whom whose when where why how i me my we you your it its this that these those there of in on at to for from by with about and or but if so than then as tell say says said explain give show find book books page pages author any some more most my all into between difference mean means'.split(' '));
const root = (w) => w.length > 5 ? w.replace(/(ing|edly|ed|ies|es|s|ly)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w;
export const termsOf = (q) => [...new Set((q.toLowerCase().match(/[\p{L}\p{M}\p{N}]{2,}/gu) || []).filter((w) => !STOP.has(w)).map(root))].slice(0, 12);
const rest = () => new Promise((r) => setTimeout(r, 0));

/** The words of one book, page by page; read out of the file the first time only. Null when the file is not on this device. */
export async function pagesOf(c, id, signal, until = Infinity, stop) {
  const f = await S.getFile(id); if (!(f instanceof Blob)) return null;
  const k = 'text:' + id, had = await S.getFile(k).catch(() => null); if (had?.size === f.size && had.v === 1) return had.pages;
  let d; try { d = await c.openDoc(id, f); } catch { return []; }
  try {
    const pages = []; for (let p = 1; p <= Math.min(d.N, 2500); p++) {
      if (signal?.aborted || Date.now() > until || stop?.()) return null; if (c.busy?.()) await c.calm?.();
      pages.push((await d.text(p).catch(() => '')).replace(/\s+/g, ' ').trim()); if (p % 12 === 0) await rest();
    }
    await S.putFile(k, { v: 1, size: f.size, pages }); return pages;
  } finally { d.close(); }
}
export function best(books, terms, max = 9) { // books: [{ id, t, pages }]; each term counts more the rarer it is
  const res = terms.map((t) => new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu')), df = terms.map(() => 0), hits = []; let n = 0;
  for (const b of books) b.pages.forEach((text, i) => { if (!text) return; n++; const c = res.map((r) => (text.match(r) || []).length); if (c.some(Boolean)) { c.forEach((x, j) => { if (x) df[j]++; }); hits.push({ b, p: i + 1, text, c }); } });
  for (const x of hits) { x.s = x.c.reduce((s, k, j) => s + (k ? Math.log(1 + n / df[j]) * (1 + Math.log(k)) : 0), 0) * (.4 + x.c.filter(Boolean).length / terms.length); if (terms.some((t) => x.b.t.toLowerCase().includes(t))) x.s *= 1.15; }
  const per = new Map(), out = []; for (const x of hits.sort((a, b) => b.s - a.s)) { const k = per.get(x.b.id) || 0; if (k >= 3) continue; per.set(x.b.id, k + 1); out.push(x); if (out.length === max) break; }
  return out.map((x) => { const at = Math.max(0, x.text.search(new RegExp(res[x.c.indexOf(Math.max(...x.c))].source, 'iu')) - 350), a = at ? x.text.indexOf(' ', at) + 1 : 0; return { id: x.b.id, t: x.b.t, p: x.p, text: x.text.slice(a, a + 850) }; });
}
export async function find(c, q, say, signal) {
  const terms = termsOf(q); if (!terms.length) return { src: [], why: 'Use a few more telling words in your question.' };
  const ids = [...S.books].sort((a, b) => (b[1].opened || 0) - (a[1].opened || 0)).map(([id]) => id), books = [], until = Date.now() + 30000; let left = 0, away = 0, i = 0;
  for (const id of ids) { if (signal?.aborted) return { src: [], why: '' }; say(`Looking through your books… ${++i} of ${ids.length}`); const pages = await pagesOf(c, id, signal, until); if (pages) books.push({ id, t: S.books.get(id)?.title || 'Untitled', pages }); else if (Date.now() > until) left++; else away++; }
  const src = best(books, terms).map((x, n) => ({ ...x, n: n + 1 }));
  const gap = [left ? `${left} could not be read in time; ask again and they are included` : '', away ? `${away} are not on this device; open them once to include them` : ''].filter(Boolean).join('. ');
  if (!src.length) return { src, why: `Nothing about this in the ${books.length} books looked through.${gap ? ` ${gap}.` : ''}` };
  return { src, text: src.map((s) => `[${s.n}] ${s.t}, page ${s.p}: ${s.text}`).join('\n\n').slice(0, 8900), gap };
}
/** Quietly, one book at a time, so that a question later has nothing to wait for. Each book once while the app runs; it ends at the next page when the reader comes back. */
const seen = new Set();
export async function prepare(c, stop) {
  for (const [id, b] of [...S.books].sort((x, y) => (y[1].opened || 0) - (x[1].opened || 0))) {
    if (stop()) return; const k = `${id}:${b.size || 0}`; if (seen.has(k)) continue; if ((b.size || 0) <= 6e7) await pagesOf(c, id, null, Infinity, stop).catch(() => {}); if (stop()) return;
    seen.add(k); await new Promise((r) => setTimeout(r, 1500));
  }
}
