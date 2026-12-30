// One box for any question, from the front page or the home screen widget: typed or spoken. Answers come from Gemini, with today's prices and headlines along.
import * as AI from './ai.js';
import * as News from './news.js';
import { ask2 } from './android.js';

export const canListen = () => typeof window.Native?.voice === 'function';
let lang = 'en-IN'; try { lang = localStorage.getItem('ns-voice') === 'hi-IN' ? 'hi-IN' : 'en-IN'; } catch { /* fine */ }
export const voiceLang = (v) => { if (v) { lang = v; try { localStorage.setItem('ns-voice', v); } catch { /* fine */ } } return lang; };
/** What was said, or '' when nothing was. */
export async function listen(toast) { try { return (await ask2((id) => window.Native.voice(id, lang))).t || ''; } catch (e) { if (e?.code === 'novoice') toast?.('This device has no speech input. Install Google’s app for it, or type your question.'); return ''; } }
const why = (e) => ({ offline: 'There is no internet right now.', auth: 'Connect Google Drive first: it is also the key to Gemini.', limit: 'Today’s free Gemini limit is used up. It comes back tomorrow.', play: 'Gemini needs Google Play services on this device.' }[e?.code] || 'Gemini is busy right now. Try again in a moment.');

const talk = []; // stays while the app is open, so a closed sheet can be taken up again
export function openAsk(c, { voice = false, q = '', where = 'any' } = {}) {
  const { h, sheet } = c; let ac = null, run = 0;
  const thread = h('div', { class: 'ask-thread' }), note = h('p', { class: 'dim', role: 'status', hidden: true });
  const box = h('input', { type: 'text', class: 'grow', placeholder: 'Ask anything…', 'aria-label': 'Your question', maxLength: 400, enterKeyHint: 'send', onfocus: () => { AI.warm(); if (where === 'any') News.prices(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ask(box.value); } } });
  const send = h('button', { class: 'btn', onclick: () => ask(box.value) }, 'Ask');
  const pick = h('div', { class: 'wrap', role: 'group', 'aria-label': 'Where to look' }), langs = canListen() ? h('div', { class: 'wrap', role: 'group', 'aria-label': 'Language you speak' }) : null;
  const paint = () => {
    pick.replaceChildren(...[['any', 'Anything'], ['books', 'Only my books']].map(([k, t]) => h('button', { class: 'chip' + (k === where ? ' on' : ''), 'aria-pressed': String(k === where), onclick: () => { where = k; box.placeholder = k === 'any' ? 'Ask anything…' : 'Ask all your books…'; paint(); } }, t)));
    langs?.replaceChildren(...[['en-IN', 'Speak English'], ['hi-IN', 'हिन्दी में बोलें']].map(([k, t]) => h('button', { class: 'chip' + (k === lang ? ' on' : ''), 'aria-label': t, onclick: () => { voiceLang(k); paint(); hear(); } }, '🎙 ' + t)));
  };
  const hear = async () => { const t = await listen(c.toast); if (t && box.isConnected) { box.value = t; ask(t); } };
  const add = (x) => { const a = h('div', { class: 'ask-a' }), row = h('div', { class: 'ask-turn' }, h('b', {}, x.q), a); thread.append(row); return { row, a }; };
  const links = (a, src) => { if (src?.length) a.append(h('div', { class: 'wrap ask-src' }, ...src.map((s) => h('button', { class: 'chip', onclick: () => { c.closeSheet(); c.goTo(s.id, s.p, 0); } }, `${s.t.slice(0, 38)}, p. ${s.p}`)))); };
  for (const x of talk) { const { a } = add(x), v = AI.createStreamView(a); v.push(x.a); v.finish(); links(a, x.src); }

  async function ask(raw) {
    const text = String(raw || '').trim().slice(0, 400); if (!text) return box.focus();
    if (AI.hasConsent() !== true) { note.hidden = false; return note.replaceChildren('Your question is sent to Google Gemini. ', h('button', { class: 'chip', onclick: () => { AI.setConsent(true); note.hidden = true; ask(text); } }, 'Allow')); }
    ac?.abort(); const my = ac = new AbortController(), n = ++run, from = where; box.value = ''; note.hidden = false; note.textContent = from === 'books' ? 'Looking through your books…' : 'Asking Gemini…';
    const { row, a } = add({ q: text }); row.scrollIntoView({ block: 'nearest' }); const v = AI.createStreamView(a), prev = talk.slice(-3).map((x) => `Reader: ${x.q}\nYou: ${x.a.slice(0, 850)}`).join('\n\n');
    try {
      let p, src = [], gap = '';
      if (from === 'books') { const M = await import('./library-search.js'), r = await M.find(c, text, (s) => { if (n === run) note.textContent = s; }, my.signal); src = r.src; gap = r.gap || ''; if (my.signal.aborted) throw { code: 'abort' }; if (!src.length) { note.textContent = r.why; row.remove(); return; } p = { mode: 'books', title: 'My library', text: r.text, question: text, prev }; }
      else p = { mode: 'newsask', title: 'A question from the front page, no story is open', text: 'There is no story: the reader simply asks a question.', question: text, prev, ...await News.liveFor(text) };
      if (my.signal.aborted) throw { code: 'abort' };
      const r = await AI.streamExplain(p, { signal: my.signal, onDelta: (d) => { if (n === run) { note.hidden = true; v.push(d); } } }); v.finish(); if (my.signal.aborted) return;
      src = src.filter((s) => r.text.includes(`[${s.n}]`)).concat(src.filter((s) => !r.text.includes(`[${s.n}]`))).slice(0, 5); links(a, src); talk.push({ q: text, a: r.text, src }); if (talk.length > 12) talk.shift(); note.hidden = !gap; if (gap) note.textContent = gap + '.';
    } catch (e) { v.cancel(); if (my.signal.aborted || e?.code === 'abort') { if (!a.textContent.trim()) row.remove(); return; } row.remove(); box.value = text; note.hidden = false; note.textContent = why(e); if (e?.code === 'auth') c.connectSheet?.(); }
  }
  paint(); sheet('Ask Gemini', pick, thread, note, h('div', { class: 'row', style: 'margin-top:12px' }, box, send), langs);
  c.onClose?.(() => { run++; ac?.abort(); });
  if (q) ask(q); else if (voice && canListen()) hear(); else box.focus({ preventScroll: true });
}
