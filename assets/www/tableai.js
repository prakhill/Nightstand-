// Table & Chart Tap-to-Explain: finds the rows of numbers, the caption and the words around them on one page (PDF, scan or EPUB)
// and lets Gemini explain them. aiSheet() is the one sheet shared with recap.js and bookmap.js: consent, cache, stream, errors, buttons.
import * as AI from './ai.js';
import { cleanText, clip } from './bookmind.js';

/* ---------- shared: the answer as DOM nodes, never innerHTML ---------- */
const PAGE = /(\*\*[^*]+\*\*|\[(?:pp?\.|page)\s*\d+(?:\s*[-–,]\s*\d+)*\])/gi;
function rich(h, parent, text, maxPage, onJump) {
  for (const part of String(text || '').split(PAGE)) {
    if (!part) continue;
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) { const b = h('strong'); rich(h, b, part.slice(2, -2), maxPage, onJump); parent.append(b); continue; }
    const pg = /^\[p/i.test(part) ? Number(part.match(/\d+/)?.[0]) : 0;
    if (pg >= 1 && pg <= maxPage && onJump) parent.append(h('button', { type: 'button', class: 'chip', 'aria-label': `Go to page ${pg}`, style: 'min-height:28px;padding:0 9px;margin:0 3px;font-size:12.5px;vertical-align:baseline', onclick: () => onJump(pg) }, `p. ${pg} →`));
    else parent.append(document.createTextNode(part)); // a page that does not exist stays plain text
  }
}
export function renderAnswer(h, host, text, { maxPage = 0, onJump = null } = {}) {
  host.replaceChildren(); let ul = null;
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim(); if (!line) { ul = null; continue; }
    const li = line.match(/^[-*•]\s+(.*)/), hd = line.match(/^#{1,4}\s+(.*)/);
    if (li) { if (!ul) host.append(ul = h('ul', { class: 'ai-ul' })); const e = h('li'); rich(h, e, li[1], maxPage, onJump); ul.append(e); continue; }
    ul = null; const e = h(hd ? 'h4' : 'p', { class: hd ? 'ai-h' : 'ai-p' }); rich(h, e, hd ? hd[1] : line, maxPage, onJump); host.append(e);
  }
}
export const plainText = (t) => String(t || '').replace(/^#{1,4}\s+/gm, '').replace(/\*\*/g, '').trim(); // for notes and copying

const WHY = { offline: 'There is no internet right now.', limit: 'Today’s free Gemini limit is used up.', auth: 'Connect Google Drive first.', play: 'Google Play services are needed for this.', bad: 'This text could not be sent.' };
const why = (e) => WHY[e?.code] || 'Gemini is busy right now. Try again in a minute.';

/* spec: { heading, sub, consent, allow, working, gather(signal), buttons(answer, g), follow }
   gather gives { stop: 'why not' } or { mode, sig, title, key, params, done, maxPage, onJump, note: { key, book, p, head }, find?() } */
export async function aiSheet(ctx, spec) {
  const { S, h, sheet, closeSheet, toast, onClose, connectSheet } = ctx;
  if (AI.hasConsent() !== true) {
    sheet(spec.heading, h('p', {}, spec.consent + ' You are asked this only once.'),
      h('div', { class: 'row', style: 'gap:8px' }, h('button', { class: 'btn q grow', onclick: () => closeSheet() }, 'Not now'), h('button', { class: 'btn grow', onclick: () => { AI.setConsent(true); aiSheet(ctx, spec); } }, spec.allow)));
    return;
  }
  const run = async (force = false) => {
    const ac = new AbortController(), gone = () => ac.signal.aborted; // one of its own for every run: opening the new sheet closes the old one, which stops the old run only
    const status = h('p', { class: 'dim', role: 'status' }, spec.working), out = h('div', { class: 'ai-ans' }), actions = h('div', { class: 'wrap', style: 'margin-top:14px', hidden: true }), more = h('div', { style: 'margin-top:12px' });
    sheet(spec.heading, spec.sub ? h('p', { class: 'dim', style: 'margin:0 0 10px' }, spec.sub) : null, status, out, actions, more);
    onClose?.(() => ac.abort()); // only after sheet(): that one closes whatever was open before
    const again = (label = 'Try again', f = force) => h('button', { class: 'chip', onclick: () => run(f) }, label);
    const failed = (text) => { status.textContent = text; actions.hidden = false; actions.replaceChildren(again()); };

    let g; try { g = await spec.gather(ac.signal); } catch (e) { if (!gone()) failed(e?.say || 'The pages could not be read.'); return; }
    if (gone()) return;
    if (g.stop) { status.textContent = g.stop; return; }

    const show = (ans) => {
      status.textContent = g.done;
      renderAnswer(h, out, ans, { maxPage: g.maxPage, onJump: g.onJump });
      const save = h('button', { class: 'chip', onclick: async () => {
        save.disabled = true;
        try { await S.save('marks', g.note.key, { t: 'note', book: g.note.book, p: g.note.p, o: 0, n: `${g.note.head}\n\n${plainText(ans)}`, at: Date.now() }); save.textContent = 'Saved in Notes'; toast('Saved in Notes'); } catch { save.disabled = false; toast('The note could not be saved'); }
      } }, spec.saveLabel || 'Save in Notes');
      actions.hidden = false;
      actions.replaceChildren(...[...(spec.buttons?.(ans, g) || []), save, ctx.copy ? h('button', { class: 'chip', onclick: () => ctx.copy(plainText(ans)) }, 'Copy') : null, again('Run again', true)].filter(Boolean));
      if (spec.follow) more.replaceChildren(followUp(ctx, g, ans, ac.signal, spec.follow));
    };

    if (!force) {
      const c = await (g.find ? g.find() : AI.getCached(S, g.mode, g.sig, g.title, g.key)).catch(() => null);
      if (gone()) return; if (c?.text) return show(c.text);
    }
    status.textContent = g.asking || 'Asking Gemini…';
    const sv = AI.createStreamView(out);
    try {
      const r = await AI.streamExplain({ ...g.params, mode: g.mode }, { signal: ac.signal, onDelta: (d) => sv.push(d) });
      sv.finish(); if (gone()) return;
      if (!r?.text?.trim()) throw { code: 'busy' };
      if (r.whole) await AI.putCached(S, g.mode, g.sig, g.title, g.key, r.text, r.left).catch(() => {}); // an answer cut off on the way is never kept
      if (gone()) return; show(r.whole ? r.text : r.text + '\n\n(The answer was cut off here. Run it again for the whole one.)');
    } catch (e) {
      if (gone() || e?.code === 'abort') { sv.cancel(); return; }
      sv.finish();
      if (e?.code === 'auth' && connectSheet) return connectSheet();
      failed(why(e));
    }
  };
  return run();
}

// a question about the thing just explained, answered under it
function followUp(ctx, g, first, signal, placeholder) {
  const { S, h } = ctx, talk = h('div'); let prev = first, busy = false;
  const box = h('input', { type: 'text', placeholder, maxLength: 400, 'aria-label': placeholder }), send = h('button', { class: 'btn ai-send', type: 'submit' }, 'Send');
  const form = h('form', { class: 'row ai-ask', onsubmit: (e) => { e.preventDefault(); const q = box.value.trim(); if (!q || busy) return; box.value = ''; ask(q); } }, box, send);
  async function ask(q) {
    busy = send.disabled = true; const body = h('div', { class: 'ai-ans' }), msg = h('p', { class: 'dim', role: 'status' }, 'Asking Gemini…'); const turn = h('div', { class: 'ai-turn ai-fu' }, h('div', { class: 'ai-q-lab' }, q), body, msg); talk.append(turn);
    try {
      const hit = await AI.getCached(S, 'ask', q, g.title, g.key).catch(() => null); let t = hit?.text;
      if (!t) {
        const sv = AI.createStreamView(body), all = g.params.text, related = []; for (let i = 6000; i < all.length && related.length < 4; i += 690) related.push(all.slice(i, i + 690)); // 'ask' takes 6000 letters: the rest goes along beside it
        const r = await AI.streamExplain({ ...g.params, text: all.slice(0, 6000), related, mode: 'ask', question: q, prev }, { signal, onDelta: (d) => { msg.hidden = true; sv.push(d); } }).catch((e) => { sv.finish(); throw e; }); sv.finish(); t = r.text; if (!t?.trim()) throw { code: 'busy' };
        if (r.whole) AI.putCached(S, 'ask', q, g.title, g.key, t, r.left).catch(() => {});
      }
      if (signal.aborted) return; msg.remove(); renderAnswer(h, body, t); prev = t;
    } catch (e) { if (signal.aborted) return; msg.hidden = false; msg.textContent = why(e); if (!box.value) box.value = q; } finally { busy = send.disabled = false; }
  }
  return h('div', {}, talk, form);
}

/* ---------- finding the table ---------- */
const MAX = 7500;
const NUM = /^[([]?[-+−–]?\s*(?:₹|\$|€|£|rs\.?|inr|usd)?\s*[-+−–(]?\s*(?:\d[\d,]*(?:\.\d+)?|\.\d+)\s*(?:%|x|×|bps|cr|mn|bn)?[)\]]?[*†‡]?$/i, NIL = /^(?:[-–—]+|n\.?a\.?|nil)$/i;
const CAPTION = /^(?:table|figure|fig\.?|chart|exhibit|graph|diagram)\s*(?:no\.?\s*)?[\dA-Z]{1,3}(?:[.\-–]\d+)*\b/i;
const STATEMENT = /\b(?:balance sheet|income statement|profit (?:and|&) loss|statement of (?:profit|income|cash|financial|changes|operations)|cash flows?(?: statement)?|financial highlights|key ratios|segment (?:results|revenue))\b/i;

// one line of the page: its cells, and how much of it is numbers
function lineOf(cells) {
  const c = cells.map((x) => cleanText(x)).filter(Boolean), t = c.join(' | '); if (!t) return null;
  const w = c.join(' ').split(' ').filter((x) => !/^\.{2,}$/.test(x)), n = w.filter((x) => NUM.test(x)).length, nil = w.filter((x) => NIL.test(x)).length;
  const later = c.slice(1).filter((x) => NUM.test(x) || NIL.test(x)).length; // whole cells of figures; the first cell may be only the number of a list
  const row = (c.length >= 2 && later >= 1 && n >= 1) || (c.length >= 3 && n >= 1 && t.length < 160) || (n >= 2 && (n + nil) / w.length >= .35 && t.length < 200);
  return { t, row, wide: c.length >= 3 || n >= 3, figure: n > 0 && n + nil === w.length, short: t.length < 80 };
}
function cellsOf(r, scan) {
  if (r.segs?.length > 1) return r.segs.map((s) => s.t);
  if (!scan || !(r.map?.length > 1)) return [r.t];
  const out = []; let from = 0; // a scan gives single words: a wide gap between two of them starts a new column
  for (let i = 1; i < r.map.length; i++) { const [, , x, w] = r.map[i - 1], [at, , nx] = r.map[i]; if (nx - (x + w) > 1.6 * (r.size || 10)) { out.push(r.t.slice(from, at)); from = at; } }
  out.push(r.t.slice(from)); return out;
}
async function linesOf(x, p) {
  if (x.epub) return (x.P?.[p] || []).flatMap((b) => b.img ? (b.alt ? [[b.alt]] : []) : String(b.t || '').split('\n').map((l) => l.split(/\s{3,}|\t/))).map(lineOf).filter(Boolean);
  const raw = await x.raw(p); return raw?.rows?.length ? raw.rows.map((r) => lineOf(cellsOf(r, raw.scan))).filter(Boolean) : [lineOf([raw?.text || ''])].filter(Boolean);
}
// runs of table rows; a few short lines between them (a wrapped label, "Current assets") belong to the table
function groupsOf(L) {
  const out = [];
  for (let i = 0; i < L.length; i++) {
    if (!L[i].row && !L[i].figure) continue; let z = i, rows = 0, wide = 0, figs = 0, gap = 0;
    for (let j = i; j < L.length; j++) { if (L[j].row || L[j].figure) { z = j; gap = 0; if (L[j].row) { rows++; if (L[j].wide) wide++; } else figs++; } else if (!L[j].short || CAPTION.test(L[j].t) || ++gap > 2) break; }
    if (rows >= 3 || wide >= 2 || rows + figs >= 5) { let a = i; while (a > 0 && a > i - 3 && L[a - 1].short && !/[.;]$/.test(L[a - 1].t) && !(out.length && a - 1 <= out[out.length - 1].z)) a--; out.push({ a, z }); }
    i = z;
  }
  return out;
}
const captionNear = (L, a, z) => { // the numbered caption closest to the table, else the name of a statement above it
  const near = []; for (let i = Math.max(0, a - 5); i <= Math.min(L.length - 1, z + 4); i++) if (CAPTION.test(L[i].t) && L[i].t.length < 260) near.push([i < a ? a - i : i > z ? i - z : 0, i]);
  near.sort((x, y) => x[0] - y[0]); if (near.length) return L[near[0][1]].t; for (let i = Math.min(z, a + 3); i >= Math.max(0, a - 5); i--) if (!L[i].row && L[i].t.length < 160 && STATEMENT.test(L[i].t)) return L[i].t; return '';
};

/** The tables and captions of a page. Goes straight into openTableExplain. `found` is false when it is simply the text of the page. */
export async function extractPageTables(R, pageNum) {
  const p = Math.max(1, Math.min(R?.N || 1, Math.round(pageNum || R?.pos?.p || 1))), none = { pageNum: p, tableText: '', figureCaption: '', tables: [], found: false };
  if (!R?.x) return none; const L = await linesOf(R.x, p).catch(() => []); if (!L.length) return none;
  const groups = groupsOf(L), tables = groups.map(({ a, z }) => ({ caption: captionNear(L, a, z), text: L.slice(a, z + 1).map((l) => l.t).join('\n') }));
  const figs = L.map((l, i) => i).filter((i) => CAPTION.test(L[i].t) && L[i].t.length < 260), figureCaption = clip(tables.find((t) => t.caption)?.caption || (figs.length ? L[figs[0]].t : ''), 200);
  if (!tables.length && !figs.length) return { ...none, tableText: clip(L.map((l) => l.t).join('\n'), MAX) };
  let head = clip(tables.map((t) => (t.caption && !t.text.includes(t.caption) ? t.caption + '\n' : '') + t.text).join('\n\n') || figs.map((i) => L[i].t).join('\n'), MAX);
  // the words around it, the nearest lines first, given back in the order of the page
  const taken = new Set(groups.flatMap(({ a, z }) => Array.from({ length: z - a + 1 }, (_, i) => a + i))), marks = groups.length ? groups.flatMap((g) => [g.a, g.z]) : figs; if (!groups.length) figs.forEach((i) => taken.add(i));
  const far = (i) => Math.min(...marks.map((m) => Math.abs(m - i))), keep = []; let room = MAX - head.length - 30;
  for (const i of L.map((_, k) => k).filter((k) => !taken.has(k)).sort((x, y) => far(x) - far(y) || x - y)) { if (L[i].t.length + 1 > room) break; room -= L[i].t.length + 1; keep.push(i); }
  if (keep.length) head += '\n\nText around it:\n' + keep.sort((x, y) => x - y).map((i) => L[i].t).join('\n');
  return { pageNum: p, tableText: head, figureCaption, tables, found: true };
}

const short = (s) => { let n = 5381; for (let i = 0; i < s.length; i++) n = Math.imul(n, 33) ^ s.charCodeAt(i); return (n >>> 0).toString(36); };
export async function openTableExplain(ctx, opts = {}) {
  const { R, S } = ctx, id = R.id, b = S.books.get(id); if (!b || !R.x) return;
  const p = opts.pageNum || R.pos?.p || 1, title = b.title || 'This document';
  return aiSheet(ctx, {
    heading: 'Explain this table', sub: `${title}, page ${p}`, allow: 'Allow and explain', working: 'Reading the numbers on this page…', follow: 'Ask about these numbers…',
    consent: 'To explain a table or chart, the text of this page is sent to Google Gemini.',
    gather: async () => {
      const got = opts.tableText?.trim() ? { found: true, ...opts } : await extractPageTables(R, p), text = clip(String(got.tableText || '').trim(), 8700), cap = clip(cleanText(opts.figureCaption || got.figureCaption || ''), 200);
      if (text.length < 12) return { stop: 'There is no text on this page that can be read. If it is a scanned page, read its words first.' };
      return {
        mode: 'table', sig: `${id}:${p}`, title, key: cap + '\n' + text, asking: got.found === false ? 'No clear table found: explaining the whole page…' : 'Working through the numbers…',
        params: { title, author: b.author || '', chapter: cap, where: `page ${p} of ${R.N || p}`, text }, done: got.found === false ? 'No clear table was found, so this explains the whole page.' : cap || `The numbers on page ${p}, explained.`,
        note: { key: `${id}/tbl${p}-${short(text)}`, book: id, p, head: `Table explained: ${cap || 'page ' + p}` },
      };
    },
  });
}
