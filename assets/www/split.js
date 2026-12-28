// The book on the left, your notes or Gemini on the right: only on a wide screen lying on its side.
// ctx: { R, S, h, toast, relayout, jump, pageText, syncSoon?, chapter?, connectSheet?, paintMarks? }
import * as AI from './ai.js';

const W = 340, STEP = 60, $ = (s) => document.querySelector(s);
const ERR = { offline: 'There is no internet right now.', limit: 'Today’s free answers are used up. They come back tomorrow.', auth: 'Connect Google Drive once, so Gemini knows it is you.', play: 'Gemini needs Google Play services on this device.', unavailable: 'Gemini works only in the Android app.', bad: 'Gemini could not read this page.', picture: 'This page is a picture. Read its words first, from the search or the menu, and then ask.', busy: 'Gemini is busy. Try again in a minute.' };
const PLAIN = (t) => t.replace(/^##\s+/gm, '').replace(/\*\*/g, '');

let pane = null, C = null, U = null, bookId = null, typing = 0;
const drafts = new Map(), talks = new Map(); // per book, until the app is closed: words not yet saved, and the conversation

export const canSplit = () => innerWidth > 900 && innerWidth > innerHeight;
export const isSplitOpen = () => !!pane;

function css() {
  if ($('#ns-split-css')) return; const s = document.createElement('style'); s.id = 'ns-split-css';
  s.textContent = `#rd.split-on{padding-right:calc(${W}px + var(--sr))}
#splitPane{position:absolute;top:0;right:0;bottom:0;width:calc(${W}px + var(--sr));padding:var(--st) var(--sr) var(--sb) 0;background:var(--card);color:var(--ink);border-left:1px solid var(--line);display:flex;flex-direction:column;overflow:hidden;z-index:3}
#rd.split-on>.chrome{right:calc(${W}px + var(--sr))}#rd.split-on>#top{padding-right:6px}#rd.split-on>#bot{padding-right:18px}
#rd.split-on>#sel,#rd.split-on>#pens{left:calc((100% - ${W}px - var(--sr))/2);max-width:calc(100% - ${W}px - var(--sr) - 12px)}
#rd.split-type>#view{flex:none;height:var(--split-h)}
#splitPane .sp-top{display:flex;align-items:center;gap:4px;padding:6px 4px 6px 12px;border-bottom:1px solid var(--line);flex:none}#splitPane .sp-top .seg{flex:1}
#splitPane .sp-body{flex:1;min-height:0;display:flex;flex-direction:column}#splitPane .sp-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:0 14px 14px}
#splitPane .it q{font-size:15px}#splitPane .it em{font-size:15px}#splitPane .sp-foot{flex:none;border-top:1px solid var(--line);padding:10px 14px 12px;display:flex;flex-direction:column;gap:8px}
#splitPane textarea,#splitPane input{width:100%;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:10px 12px;font-size:16px;line-height:1.4;min-height:46px}#splitPane textarea{height:74px;resize:none;display:block}
#splitPane .sp-foot .btn{min-height:44px;width:100%}#splitPane .btn:disabled{opacity:.5}#splitPane .sp-ask{display:flex;gap:8px}#splitPane .sp-ask input{flex:1}#splitPane .sp-ask .btn{width:auto;padding:0 16px}
#splitPane .chip{border:1px solid var(--line)}#splitPane .sp-turn{padding:14px 0;border-bottom:1px solid var(--line)}#splitPane .sp-turn .chip{margin-top:10px}#splitPane .ai-disc{margin:0}
#splitPane .ai-consent .btn{min-height:44px}[data-paper=ink] #splitPane{border-left:2px solid #000}`;
  document.head.append(s);
}

/* ---------- open, close, follow the page ---------- */
const relay = () => { if (C?.R?.id && C.R.x) C.relayout?.(); };
export function openSplit(ctx, tab = 'notes') {
  if (!ctx?.R?.id || !canSplit()) return false; tab = tab === 'ask' || tab === 'gemini' ? 'ask' : 'notes';
  if (pane) { C = ctx; if (bookId === ctx.R.id) { show(tab); return true; } closeSplit(ctx); }
  css(); C = ctx; bookId = ctx.R.id; pane = build(); $('#rd').append(pane); $('#rd').classList.add('split-on'); addEventListener('resize', turned); show(tab); refreshSplit(); relay(); return true;
}
export function closeSplit(ctx) { // true if it was open
  if (!pane) return false; if (ctx?.R) C = ctx;
  if (pane.contains(document.activeElement)) document.activeElement.blur(); // the keyboard goes with it
  talks.get(bookId)?.ac?.abort(); clearTimeout(typing); removeEventListener('resize', turned); pane.remove(); pane = U = null; bookId = null;
  $('#rd').classList.remove('split-on', 'split-type'); relay(); return true;
}
export function toggleSplit(ctx, tab = 'notes') { if (pane) { closeSplit(ctx); return false; } return openSplit(ctx, tab); }
export const back = () => closeSplit();
const turned = () => { if (!canSplit()) closeSplit(); };

export function refreshSplit() { // after every page turn and every change of the notes; what is being typed stays
  if (!pane) return; if (C.R.id !== bookId) return void closeSplit(); const p = C.R.pos?.p || 1;
  if (U.p !== p) { U.p = p; U.ta.placeholder = `Add a note on page ${p}`; U.ta.setAttribute('aria-label', `Add a note on page ${p}`); U.save.textContent = `Save on page ${p}`; U.q.placeholder = `Ask about page ${p}`; }
  if (!U.notes.hidden) list();
}

function build() {
  const { h } = C, id = bookId, d = drafts.get(id) || drafts.set(id, { note: '', ask: '' }).get(id);
  const tab = (k, l) => h('button', { 'aria-pressed': 'false', onclick: () => show(k) }, l), tn = tab('notes', 'Notes'), ta2 = tab('ask', 'Ask Gemini');
  const listEl = h('div', { class: 'sp-list' }), ta = h('textarea', { value: d.note, maxLength: 8000, oninput: () => { d.note = ta.value; save.disabled = !ta.value.trim(); } }), save = h('button', { class: 'btn', disabled: !d.note.trim(), onclick: () => addNote(d) }, 'Save');
  const talk = h('div', { class: 'sp-list', 'aria-live': 'polite' }), q = h('input', { type: 'text', value: d.ask, maxLength: 400, 'aria-label': 'Ask Gemini about this page', enterKeyHint: 'send', autocomplete: 'off', oninput: () => { d.ask = q.value; } }), send = h('button', { class: 'btn', type: 'submit' }, 'Ask');
  const form = h('form', { class: 'sp-ask', onsubmit: (e) => { e.preventDefault(); const t = q.value.trim(); if (t) ask(t); } }, q, send);
  const notes = h('div', { class: 'sp-body' }, listEl, h('div', { class: 'sp-foot' }, ta, save)), gem = h('div', { class: 'sp-body', hidden: true }, talk, h('div', { class: 'sp-foot' }, form, h('p', { class: 'ai-disc' }, 'This page and your question are sent to Google. Answers can be wrong.')));
  U = { tn, ta2, notes, gem, listEl, ta, save, talk, q, send, max: STEP, sig: null, p: 0 };
  const el = h('aside', { id: 'splitPane', 'aria-label': 'Notes and questions beside the book' }, h('div', { class: 'sp-top' }, h('div', { class: 'seg' }, tn, ta2), h('button', { class: 'ic', 'aria-label': 'Close the side panel', title: 'Close', style: 'font-size:26px;line-height:1', onclick: () => closeSplit() }, '×')), notes, gem);
  el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }); // space and arrows here do not turn the page
  // While the keyboard is up the book keeps its height, so the page beside it does not jump to other words
  el.addEventListener('focusin', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) return; clearTimeout(typing); const rd = $('#rd'); if (rd.classList.contains('split-type')) return; rd.style.setProperty('--split-h', $('#view').offsetHeight + 'px'); rd.classList.add('split-type'); });
  el.addEventListener('focusout', () => { clearTimeout(typing); typing = setTimeout(() => $('#rd').classList.remove('split-type'), 400); });
  return el;
}
function show(k) {
  const ask = k === 'ask'; U.notes.hidden = ask; U.gem.hidden = !ask; for (const [b, on] of [[U.tn, !ask], [U.ta2, ask]]) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  if (ask) drawTalk(); else list();
}

/* ---------- notes ---------- */
function list() {
  const { S, h, jump } = C, l = S.marksOf(bookId).filter((m) => (m.t === 'hl' || m.t === 'note') && (m.q || m.n)), sig = U.max + '|' + l.map((m) => `${m.id}:${m.updated || 0}`).join(); if (sig === U.sig) return; U.sig = sig;
  const cut = (t, n) => t.length > n ? t.slice(0, n) + '…' : t, top = U.listEl.scrollTop;
  U.listEl.replaceChildren(...(l.length ? l.slice(0, U.max).map((m) => h('button', { class: 'it ' + (m.c || ''), 'data-mark': m.id, onclick: () => jump(m.p, m.o || 0) }, m.q ? h('q', {}, cut(m.q, 260)) : null, m.n ? h('em', {}, cut(m.n, 500)) : null, h('small', {}, `Page ${m.p}`))) : [h('p', { class: 'dim' }, 'Your highlights and notes in this book will be listed here. Write the first one below.')]), ...(l.length > U.max ? [h('button', { class: 'chip', style: 'margin-top:12px', onclick: () => { U.max += STEP; list(); } }, `Show more, ${l.length - U.max} left`)] : []));
  U.listEl.scrollTop = top;
}
const keep = async (n, p, o) => { const { S, syncSoon } = C, id = S.id(); await S.save('marks', id, { t: 'note', book: bookId, p, o, n, at: Date.now() }); syncSoon?.(); return id; };
const place = () => [C.R.pos.p, C.R.mode === 'book' ? C.R.pos.o || 0 : 0];
async function addNote(d) {
  const n = U.ta.value.trim(); if (!n) return; const [p, o] = place(), u = U; u.ta.value = d.note = ''; u.save.disabled = true;
  const id = await keep(n, p, o); C.toast(`Note saved on page ${p}`); if (U !== u || !pane) return;
  const i = C.S.marksOf(bookId).filter((m) => (m.t === 'hl' || m.t === 'note') && (m.q || m.n)).findIndex((m) => m.id === id); if (i >= U.max) U.max = i + 1;
  list(); [...U.listEl.children].find((e) => e.dataset.mark === id)?.scrollIntoView({ block: 'nearest' });
}

/* ---------- questions ---------- */
const talkOf = (id) => talks.get(id) || talks.set(id, { turns: [], busy: false, ac: null }).get(id);
function drawTalk() {
  const { h } = C, t = talkOf(bookId); U.send.disabled = t.busy;
  if (t.turns.length) return U.talk.replaceChildren(...t.turns.map(turnEl));
  U.talk.replaceChildren(h('p', { class: 'dim' }, 'Ask anything about the page you are reading. The book stays open beside the answer.'), h('div', { class: 'wrap' }, ...['What is the main idea here?', 'Explain this page with an example'].map((x) => h('button', { class: 'chip', onclick: () => ask(x) }, x))));
}
function turnEl(x) {
  const { h, toast, connectSheet } = C, body = h('div', { class: 'ai-ans' }), kids = [h('div', { class: 'ai-q-lab' }, `${x.q} (page ${x.p})`), body];
  if (x.a) { const v = AI.createStreamView(body); v.push(x.a); v.finish(); } else if (!x.err) body.append(h('p', { class: 'dim', role: 'status' }, 'Thinking…'));
  if (x.err) kids.push(h('p', { class: 'dim', role: 'status' }, x.a ? `The answer stopped early. ${ERR[x.err] || ERR.busy}` : ERR[x.err] || ERR.busy), x.err === 'auth' && connectSheet ? h('button', { class: 'chip', onclick: () => connectSheet() }, 'Connect Drive') : ['busy', 'offline'].includes(x.err) ? h('button', { class: 'chip', onclick: () => ask(x.q) }, 'Try again') : null);
  if (x.a && x.end) { const b = h('button', { class: 'chip', disabled: !!x.saved, onclick: async () => { if (x.saved) return; x.saved = true; b.disabled = true; b.textContent = 'Saved in Notes'; await keep(`${x.q}\n\n${PLAIN(x.a).trim()}`, x.p, x.o); toast(`Saved in Notes, page ${x.p}`); } }, x.saved ? 'Saved in Notes' : 'Save answer to Notes'); kids.push(b); }
  return h('div', { class: 'sp-turn' }, ...kids);
}
function consent(q) {
  const { h } = C; U.talk.replaceChildren(h('div', { class: 'ai-consent' }, h('p', {}, 'To answer, this page and your question are sent to Google’s Gemini. OK?'), h('div', { class: 'wrap' }, h('button', { class: 'btn grow', onclick: () => { AI.setConsent(true); ask(q); } }, 'OK'), h('button', { class: 'btn q grow', onclick: () => { AI.setConsent(false); drawTalk(); } }, 'Not now'))));
}
async function ask(q) {
  const id = bookId, t = talkOf(id), { S, R } = C; if (t.busy || !pane) return; if (AI.hasConsent() !== true) return consent(q);
  const [p, o] = place(), b = S.books.get(id), title = b?.title || '', chapter = C.chapter?.()?.t || '', prev = t.turns.findLast((x) => x.a && x.end)?.a || '', x = { q, a: '', p, o, err: '', end: false, saved: false }, ac = t.ac = new AbortController();
  while (t.turns.at(-1)?.err && !t.turns.at(-1).a) t.turns.pop(); // a question that got no answer makes way for the next
  t.busy = true; t.turns.push(x); const d = drafts.get(id); if (d) d.ask = ''; U.q.value = ''; drawTalk(); U.talk.scrollTop = U.talk.scrollHeight;
  let view = null; const here = () => pane && bookId === id, mine = U;
  try {
    const text = (await C.pageText().catch(() => '') || '').trim().slice(0, 6000); if (ac.signal.aborted) throw { code: 'abort' }; if (text.length < 20) throw { code: 'picture' };
    const ck = prev ? `${q}\n${prev}` : q, old = await AI.getCached(S, 'ask', ck, title, text).catch(() => null); if (ac.signal.aborted) throw { code: 'abort' };
    if (old) x.a = old.text;
    else {
      const r = await AI.streamExplain({ mode: 'ask', question: q, text, title, author: b?.author || '', chapter, where: `page ${p} of ${R.N || p}`, prev }, { signal: ac.signal, onDelta: (s) => {
        x.a += s; if (!here() || U !== mine) return; const box = U.talk; if (!view) { const e = box.lastElementChild?.querySelector('.ai-ans'); if (!e) return; e.replaceChildren(); view = AI.createStreamView(e); }
        view.push(s); // stays where the reader is: an answer longer than the panel is read from its beginning
      } });
      x.a = r.text; if (r.whole) AI.putCached(S, 'ask', ck, title, text, r.text, r.left).catch(() => {});
    }
    if (!x.a.trim()) throw { code: 'busy' };
  } catch (e) { x.err = e?.code || 'busy'; } finally {
    view?.cancel(); x.end = true; t.busy = false; if (t.ac === ac) t.ac = null;
    if (x.err === 'abort') { t.turns = t.turns.filter((y) => y !== x); const k = drafts.get(id); if (k && !k.ask) k.ask = q; if (here() && !U.q.value) U.q.value = q; } // closed meanwhile: the question waits in its box
    if (here()) { const top = U.talk.scrollTop; drawTalk(); U.talk.scrollTop = top; }
  }
}
