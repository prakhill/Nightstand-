// "Book in 5 Minutes": a map of the whole book made from its table of contents and opening pages, before the reading starts.
// Works from the library too: the book is opened for reading only and closed again.
import { Extractor } from './extract.js';
import { cleanText, clip, getPageText } from './bookmind.js';
import { aiSheet } from './tableai.js';

const MAX = 9800;
const says = (say) => Object.assign(new Error(say), { say });

// the same walk as the reader's own outline() in app.js
async function outlineOf(doc) {
  if (doc.epub) return doc.toc || [];
  const o = await doc.getOutline?.().catch(() => null), out = []; if (!o) return out;
  const walk = async (items, d) => { for (const it of items) { if (out.length > 400) return; try { let t = it.dest; if (typeof t === 'string') t = await doc.getDestination(t); if (t) out.push({ t: it.title, d, p: (typeof t[0] === 'number' ? t[0] : await doc.getPageIndex(t[0])) + 1 }); } catch { /* broken entry */ } if (d < 2 && it.items?.length) await walk(it.items, d + 1); } };
  await walk(o, 0); return out;
}
function tocText(toc) {
  const line = (t) => `${'  '.repeat(t.d || 0)}- ${clip(cleanText(t.t || ''), 110)} [p. ${t.p}]`; let l = toc.filter((t) => t.t && t.p >= 1);
  for (const deep of [1, 0]) if (l.map(line).join('\n').length > 4500) { const f = l.filter((t) => (t.d || 0) <= deep); if (f.length >= 3) l = f; }
  let out = ''; for (const t of l) { const s = line(t); if (out.length + s.length + 1 > 4500) { out += '\n(more chapters follow)'; break; } out += (out ? '\n' : '') + s; } return out;
}
/** Minutes to read it all: counted from the words where the text is in memory, else 1.4 minutes a page. */
export function readingMinutes(doc) {
  if (doc.epub && doc.P) { let n = 0; for (const p of doc.P) for (const b of p || []) n += b.t?.length || 0; return Math.max(1, Math.round(n / 5.8 / 230)); }
  return Math.max(1, Math.round((doc.numPages || 1) * 1.4));
}
export const spoken = (min) => { const m = min < 60 ? min : Math.round(min / 5) * 5, hrs = Math.floor(m / 60), rest = m % 60; return [hrs ? hrs + ' h' : '', rest || !hrs ? rest + ' min' : ''].filter(Boolean).join(' '); };

async function seedOf(doc, id, S, signal) {
  const N = doc.numPages, x = doc.epub ? doc : new Extractor(doc, null), toc = tocText(await outlineOf(doc)); // read afresh, so the library and the reader find the same text and the same kept map
  if (!doc.epub) for (const [n, rows] of Object.entries(await S.getFile('ocr:' + id).catch(() => null) || {})) x.setScan(+n, rows);
  const pages = []; for (let p = 1; p <= Math.min(N, 16) && pages.length < 6 && !signal.aborted; p++) { const t = await getPageText({ x, N }, p).catch(() => ''); if (t.length >= 200) pages.push([p, t]); }
  const room = Math.floor((MAX - toc.length - 60) / Math.max(1, pages.length)) - 14;
  return { N, toc, prose: pages.length, minutes: readingMinutes(doc), text: clip((toc ? 'TABLE OF CONTENTS:\n' + toc + '\n\n' : 'There is no table of contents.\n\n') + 'OPENING PAGES:\n' + pages.map(([p, t]) => `[p. ${p}] ${clip(t, room)}`).join('\n\n'), MAX) };
}
async function readBook(ctx, id, signal) {
  const { R, S } = ctx; if (R?.id === id && R.x && R.pdf) return seedOf(R.pdf, id, S, signal);
  const f = await S.getFile(id); if (!f) throw says('This book is not on this device yet. Open it once, then try again.');
  if (!ctx.openPdf) throw says('Open the book first, then try again.');
  let doc = null;
  try { doc = await ctx.openPdf(f, true); return await seedOf(doc, id, S, signal); }
  catch (e) { throw says(e?.code === 'password' ? 'This PDF is locked. Open it with its password first, then try again.' : 'This book could not be opened.'); }
  finally { try { await doc?.destroy?.(); } catch { /* already closed */ } }
}

export async function openBookMap(ctx, bookId = ctx.R?.id) {
  const { R, S, h, closeSheet } = ctx, b = S.books.get(bookId); if (!b) return;
  const title = b.title || 'This book', here = () => R?.id === bookId && !!R.x;
  const go = (p) => { closeSheet(); if (here()) { if (p) ctx.jump?.(p, 0); } else ctx.openBook?.(bookId, p ? { p, o: 0 } : undefined); };
  return aiSheet(ctx, {
    heading: 'Book in 5 minutes', sub: title, allow: 'Allow and make the map', working: 'Reading the contents and the first pages…', saveLabel: 'Save map to Notes',
    consent: 'To make the map, the table of contents and the opening pages of this book are sent to Google Gemini.',
    buttons: () => [h('button', { class: 'chip on', onclick: () => go(0) }, b.pct > 0 ? 'Continue reading' : 'Start reading')],
    gather: async (signal) => {
      const s = await readBook(ctx, bookId, signal); if (!s.prose && s.toc.length < 120) return { stop: 'There is too little text in this book for a map. If it is a scanned PDF, read its pages first.' };
      const time = `${s.N} pages, about ${spoken(s.minutes)} of reading`;
      return { mode: 'map', sig: 'v1', title, key: s.text, params: { title, author: b.author || '', where: time, text: s.text }, asking: 'Drawing the map…', done: time + '.', maxPage: s.N, onJump: here() ? ctx.jump && go : ctx.openBook && go, note: { key: `${bookId}/map`, book: bookId, p: 1, head: `Book map: ${title}` } };
    },
  });
}
