// "Where was I?": after some days away, what was read so far in a few lines. Nothing past the reader's place is ever read, sent or shown.
import * as AI from './ai.js';
import { cleanText, clip, getPageText } from './bookmind.js';
import { aiSheet } from './tableai.js';

const KEY = 'ns-recap-dismiss', AWAY = 5 * 864e5, MAX = 9500;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dismissed = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };

/** Ask BEFORE openBook(): opening a book sets book.opened to now. `id` is only needed when the book object does not carry it. */
export function shouldOfferRecap(book, id = book?.id) {
  return !!(book && !book.done && (book.pct || 0) >= .05 && book.opened && Date.now() - book.opened >= AWAY && !(id && dismissed()[id] === today()));
}
export function dismissRecap(bookId) {
  const day = today(), keep = Object.fromEntries(Object.entries(dismissed()).filter(([, d]) => d === day)); keep[bookId] = day; // yesterday's are of no use any more
  try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch { /* it is offered again, no harm */ }
}

// Notes made by Gemini sit on an early page but tell of later ones (map, X-Ray, chapter summary): they would give the story away
const MADE = /\/(?:map|xray|recap|sum\d+|tbl[^/]*)$/, MADE_TEXT = /^(?:Book map|Finance X-Ray|Recap|Summary|Table explained): /;
const front = (l, n) => { let t = ''; for (const x of l) { if (t.length + x.length + 1 > n) break; t += (t ? '\n' : '') + x; } return t; };
const back = (l, n) => front([...l].reverse(), n).split('\n').reverse().join('\n');

/** Everything read so far, at most 9500 letters. Never touches a page after `at.p`, nor the part of that page after `at.o`. */
export async function gatherRead(R, S, at = R.pos, signal) {
  const p = Math.max(1, Math.min(R.N || 1, at?.p || 1)), stop = () => signal?.aborted, parts = [];
  let toc = (R.toc || []).filter((t) => t.p >= 1 && t.p <= p && t.t); const lineOf = (t) => '- ' + clip(cleanText(t.t), 120);
  if (toc.map(lineOf).join('\n').length > 1400) { const top = toc.filter((t) => !t.d); if (top.length >= 3) toc = top; }
  const names = toc.map(lineOf), list = names.join('\n').length <= 1400 ? names.join('\n') : front(names, 400) + '\n…\n' + back(names, 950); if (list) parts.push('CHAPTERS SO FAR:\n' + list);
  const mine = S.marksOf(R.id).filter((m) => (m.t === 'hl' || m.t === 'note') && m.p <= p && (m.q || m.n) && !MADE.test(m.id || '') && !MADE_TEXT.test(m.n || '')).map((m) => `- [p. ${m.p}] ${clip(cleanText(m.q || ''), 260)}${m.n ? ` (my note: ${clip(cleanText(m.n), 220)})` : ''}`);
  if (mine.length) parts.push('WHAT THE READER HIGHLIGHTED OR NOTED:\n' + back(mine, 2000)); // the latest ones when there are too many

  const page = async (n) => stop() ? '' : cleanText(await getPageText(R, n, true).catch(() => '')), got = new Map(); let open = 0;
  for (let n = 1; n < p && n <= 12 && open < 2; n++) { const t = await page(n); if (t.length >= 200) { got.set(n, clip(t, 800)); open++; } }
  const mid = Math.round((1 + p) / 2); if (p > 8 && !got.has(mid)) { const t = await page(mid); if (t) got.set(mid, clip(t, 1000)); }
  const last = []; for (let n = Math.max(1, p - 3); n < p; n++) { const t = await page(n); if (t) last.push([n, t]); }
  if (at?.o > 0 && !stop()) { const raw = await R.x.raw(p).catch(() => null), t = cleanText(String(raw?.text || '').slice(0, at.o)); if (t.length > 20) last.push([p, t]); } // of the page itself only what lies behind the reader
  for (const [n] of last) got.delete(n);
  const early = [...got].sort((a, b) => a[0] - b[0]).map(([n, t]) => `[p. ${n}] ${t}`).join('\n\n'); if (early) parts.push('PIECES OF EARLIER PAGES:\n' + early);
  let room = MAX - parts.join('\n\n').length - 40; const end = [];
  for (let i = last.length - 1; i >= 0; i--) { const n = Math.min(last[i][1].length, Math.floor(room / (i + 1)) - 12); if (n < 80) continue; end.unshift(`[p. ${last[i][0]}] ${last[i][1].slice(-n)}`); room -= n + 12; }
  if (end.length) parts.push('THE LAST PAGES READ:\n' + end.join('\n\n'));
  return { p, text: clip(parts.join('\n\n'), MAX), prose: early.length + end.join('').length, chapter: toc.length ? clip(cleanText(toc[toc.length - 1].t), 200) : '' };
}

export async function openRecap(ctx) {
  const { R, S, closeSheet, h } = ctx, id = R.id, b = S.books.get(id); if (!b || !R.x) return;
  const at = { p: R.pos.p, o: R.pos.o || 0 }, title = b.title || 'This book', sig = (p) => `${id}:${p}`;
  return aiSheet(ctx, {
    heading: 'Where was I?', sub: title, allow: 'Allow and catch me up', working: 'Going back over what you have read…',
    consent: 'To remind you of what you have read, pieces of the pages up to your place and your notes on them are sent to Google Gemini. Later pages are never sent.',
    buttons: () => [h('button', { class: 'chip on', onclick: () => closeSheet() }, 'Continue reading')],
    gather: async (signal) => {
      const r = await gatherRead(R, S, at, signal); if (r.prose < 250) return { stop: 'There is too little text before your place to look back on. If this is a scanned book, read its pages first.' };
      return {
        mode: 'recap', sig: sig(at.p), title: '', key: '', params: { title, author: b.author || '', chapter: r.chapter, where: `page ${at.p} of ${R.N}`, text: r.text }, asking: 'Writing your recap…', done: `Only what comes before your place on page ${at.p}. No spoilers.`,
        maxPage: at.p, onJump: ctx.jump ? (n) => { closeSheet(); ctx.jump(n, 0); } : null, note: { key: `${id}/recap`, book: id, p: at.p, head: `Recap: up to page ${at.p}` },
        // a recap made up to four pages EARLIER still serves; one made further on never does, it would tell too much
        find: async () => { for (let n = at.p; n >= Math.max(1, at.p - 4); n--) { const c = await AI.getCached(S, 'recap', sig(n), '', ''); if (c) return c; } return null; },
      };
    },
  });
}
