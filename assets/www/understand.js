// Explain / Understand sheet: real Gemini explanation (streaming, cached on-device, book-aware context)
// first, with follow-ups (Simpler, In Hindi, Ask something, Read aloud, Save as note, Copy).
// Offline key sentences / hard words / facts stay folded below and open only when there is no answer.
import * as AI from './ai.js';
import { on as locked } from './lock.js';
import { cleanSel, findSentence, buildContext, clip } from './bookmind.js';

const STOP = new Set('a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves one two three also may might must would shall like well even much many still back even way make made take took come came see saw know knew get got give gave go went say said think thought time year people day man woman child world life hand part place case week company system program question work government number night point home water room mother area money story fact month lot right study book eye job word business issue side kind head house service friend father power hour game line end member law car city community name president team minute idea kid body information nothing ago lead social understand whether watch together follow around parent only stop face anything create public already speak others read level allow add office spend door health person art sure such war history party within grow result open change morning walk reason low win research girl guy early food before moment himself air teacher force offer'.split(' '));
const CUE = /\b(therefore|however|thus|hence|consequently|importantly|crucially|in short|in summary|the key|the main|means that|shows that|proves that|because|in contrast|on the other hand|remember|principle|conclusion|ultimately|essentially)\b/i;

function splitSentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 24 && s.length <= 420 && !/[•▪◦‣]/.test(s)); // a run-together list is no sentence;
}

function rankSentences(sents, count = 3) {
  const uniq = [...new Set(sents)];
  if (uniq.length <= count) return uniq.map((s, i) => ({ s, i }));
  const freq = new Map();
  const toksOf = (s) => s.toLowerCase().match(/[a-z]{4,}/g) || [];
  for (const s of uniq) for (const w of toksOf(s)) if (!STOP.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
  const scored = uniq.map((s, i) => {
    const ws = toksOf(s).filter((w) => !STOP.has(w));
    const tf = ws.reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.max(4, ws.length);
    const pos = i === 0 ? 1.6 : i === sents.length - 1 ? 1.1 : 0;
    const cue = CUE.test(s) ? 1.5 : 0;
    const len = s.length >= 50 && s.length <= 220 ? 0.6 : 0;
    return { s, i, score: tf + pos + cue + len };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.i - b.i);
}

function extractFacts(sents) {
  const out = [], seen = new Set();
  const re = /\b((?:1[5-9]|20)\d{2}|(?:₹|\$|€|£)\s?\d[\d,.]*(?:\s?(?:crore|lakh|million|billion|trillion|bn|mn|cr))?|\d+(?:\.\d+)?%|[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/g;
  for (const s of sents) {
    let m;
    while ((m = re.exec(s)) !== null) {
      const k = m[1].trim();
      if (k.length < 3 || seen.has(k.toLowerCase())) continue;
      if (/^(The|This|That|These|Those|When|Where|While|After|Before|During|Because|Although|However|Therefore)\b/.test(k)) continue;
      seen.add(k.toLowerCase());
      out.push({ label: k, sent: s });
      if (out.length >= 6) return out;
    }
  }
  return out;
}

async function hardWords(text, dict, fin) {
  const out = [], seen = new Set();
  // 1. Finance terms first
  for (const m of String(text).matchAll(/\b([A-Z]{2,6}|YoY|QoQ|bps|Capex|Opex|capex|opex)\b/g)) {
    const w = m[1], def = fin.term(w);
    if (def && !seen.has(w.toUpperCase())) {
      seen.add(w.toUpperCase());
      out.push({ word: w, def, fin: true });
      if (out.length >= 4) break;
    }
  }
  // 2. Less-common English words via offline WordNet dictionary
  const cands = [...new Set((String(text).match(/\b[a-zA-Z]{7,}\b/g) || []).map((w) => w.toLowerCase()))]
    .filter((w) => !STOP.has(w) && !seen.has(w.toUpperCase()) && !seen.has(w));
  cands.sort((a, b) => b.length - a.length);
  for (const w of cands) {
    if (out.length >= 8) break;
    const res = await dict.lookup(w).catch(() => []);
    if (res?.length) {
      const [head, entries] = res[0];
      const sense = entries?.[0]?.[1], first = Array.isArray(sense) ? sense[0] : sense || '';
      if (first && !seen.has(head)) {
        seen.add(head);
        out.push({ word: head, def: String(first).slice(0, 140) });
      }
    }
  }
  return out.slice(0, 8);
}

const ERR_COPY = {
  offline: 'No internet, so here is what the app can do by itself.',
  limit: 'Today’s free explanations are used up. They come back tomorrow.',
  busy: 'Gemini is busy. Try again in a minute.',
  auth: 'Connect Google Drive once, so Gemini knows it is you.',
  play: 'Gemini needs Google Play services on this device.',
  unavailable: 'Gemini is not available in this copy yet.',
  bad: 'Gemini could not read that passage. Try selecting a little less.',
};

// Track the single active Explain sheet so closing aborts, late answers never bleed,
// and a second tap on the same passage never starts a duplicate request.
let seq = 0, active = null;
function stopActive() {
  if (!active) return;
  const old = active;
  active = null;
  old.ac?.abort();
  old.view?.cancel();
  old.stopSpeak?.();
}

const plainQuote = (t, max = 160) => {
  const s = cleanSel(t);
  return s.length > max ? s.slice(0, max).replace(/\s+\S*$/, '') + '…' : s;
};

export async function openUnderstand(ctx, selectedText = '', selRange = null) {
  const { R, S, h, sheet, closeSheet, toast, copy, getDict, chapter, pageText, prevText, highlightQuote, savePageNote, onClose, connectSheet, stopListen } = ctx;
  const isSel = Boolean(String(selectedText || '').trim());
  const cleanedSel = isSel ? cleanSel(selectedText) : '';
  const curPage = selRange?.p || R?.pos?.p || 1;
  const dedupKey = `${R?.id || ''}|${curPage}|${isSel ? 's' : 'p'}|${cleanedSel.slice(0, 200)}`;
  const shEl = document.querySelector('#sheet');
  if (active && shEl && !shEl.hidden && active.key === dedupKey && active.busy) return;

  stopActive();
  const runId = ++seq;
  const ac = new AbortController();
  const state = active = { runId, key: dedupKey, ac, busy: true, view: null, stopSpeak: null };
  const alive = () => active === state && state.runId === runId && !ac.signal.aborted;

  const b = ctx.book || S.books.get(R.id);
  const title = b?.title || 'This page';
  const author = b?.author || '';
  const ch = chapter?.();
  const chapterTitle = ch?.t || '';

  // Immediate page-text read for whole-page mode; selections open instantaneously.
  let rawText = cleanedSel;
  let fullPageTxt = '';
  if (!isSel) {
    fullPageTxt = cleanSel(await pageText().catch(() => ''));
    if (!alive()) return;
    rawText = fullPageTxt;
    if (rawText.length < 20) {
      state.busy = false;
      sheet('Understand this page',
        h('p', {}, 'This page is a picture — read its words first (tap the page or open the menu) to understand it.'),
        h('button', { class: 'btn', style: 'width:100%;margin-top:12px', onclick: closeSheet }, 'Close'));
      onClose?.(() => { if (active === state) stopActive(); });
      return;
    }
  }

  const aiText = clip(rawText, 6000);
  const shortSel = isSel && rawText.length < 20;
  const prompt = `Explain this ${isSel ? 'passage' : 'page'} from "${title}" in simple words. Give:\n1. The main idea\n2. One concrete example\n3. What to remember\n\n${aiText}`;

  // ---- build sheet DOM nodes (zero innerHTML) ----
  const quoteEl = h('p', { class: 'ai-quote' }, '“' + plainQuote(rawText, 180) + '”');
  const consentBox = h('div', { class: 'ai-consent', hidden: true });
  const waitEl = h('div', { class: 'ai-wait', role: 'status', hidden: true },
    h('span', { class: 'ai-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('span', {}, 'Thinking…'));
  const msgText = h('p', { class: 'ai-msg-t' });
  const msgBtns = h('div', { class: 'wrap ai-msg-b', hidden: true });
  const msgBox = h('div', { class: 'ai-msg', role: 'status', hidden: true }, msgText, msgBtns);
  const convo = h('div', { class: 'ai-convo' });

  // Follow-up controls
  const readBtn = h('button', { class: 'chip', onclick: () => toggleSpeak() }, 'Read aloud');
  const saveBtn = h('button', { class: 'chip', onclick: () => saveExplainNote() }, 'Save as note');
  const copyBtn = h('button', { class: 'chip', onclick: () => copy(lastAnswer || convoText()) }, 'Copy');
  const simplerBtn = h('button', { class: 'chip', onclick: () => askTurn('simpler', '') }, 'Simpler');
  const hindiBtn = h('button', { class: 'chip', onclick: () => askTurn('hindi', '') }, 'In Hindi');
  const actions = h('div', { class: 'wrap ai-acts', hidden: true }, simplerBtn, hindiBtn, readBtn, savePageNote && !locked() ? saveBtn : null, copyBtn);

  const askInput = h('input', { type: 'text', placeholder: 'Ask something about this…', maxLength: 400, 'aria-label': 'Ask something' });
  const askSend = h('button', { class: 'btn ai-send', type: 'submit' }, 'Send');
  const askForm = h('form', { class: 'row ai-ask', hidden: true, onsubmit: (e) => {
    e.preventDefault();
    const q = askInput.value.trim();
    if (!q || state.busy) return;
    askInput.value = '';
    askTurn('ask', q);
  } }, askInput, typeof window.Native?.voice === 'function' && !locked() ? h('button', { class: 'chip', type: 'button', 'aria-label': 'Ask by voice', onclick: async () => { const t = await (await import('./ask.js')).listen(toast); if (t && !state.busy && askInput.isConnected) { askInput.value = ''; askTurn('ask', t); } } }, '🎙') : null, askSend);

  const useGeminiBtn = h('button', { class: 'chip', hidden: true, onclick: () => {
    AI.setConsent(true);
    useGeminiBtn.hidden = true;
    startFirst();
  } }, 'Use Gemini');
  const disc = h('p', { class: 'ai-disc' }, 'Explained by Gemini. The passage and a little of the book around it are sent to Google. It can be wrong.');

  // Fallback external-app buttons: visible ONLY when there is no answer.
  const fallback = h('div', { class: 'ai-fb', hidden: true },
    h('div', { class: 'lab' }, 'Explain it simply with AI'),
    h('p', { class: 'dim', style: 'font-size:13px;margin:0 0 10px' }, 'Only when you tap a button below, this page’s text goes to that app.'),
    h('div', { class: 'wrap' },
      h('button', { class: 'btn grow', onclick: () => {
        if (window.Native?.shareGemini) window.Native.shareGemini(title, prompt);
        else if (window.Native?.share) window.Native.share(title, prompt);
        else if (navigator.share) navigator.share({ title, text: prompt }).catch(() => {});
        else copy(prompt);
      } }, 'Ask Gemini'),
      h('button', { class: 'btn q grow', onclick: () => {
        if (window.Native?.share) window.Native.share(title, prompt);
        else if (navigator.share) navigator.share({ title, text: prompt }).catch(() => {});
        else copy(prompt);
      } }, 'Other app'),
      h('button', { class: 'btn q', onclick: () => copy(prompt) }, 'Copy'),
    ));

  const offBody = h('div', { class: 'ai-off-body' }, h('p', { class: 'dim', style: 'font-size:13px;margin:6px 0' }, 'Checking key sentences and words…'));
  const offFold = h('details', { class: 'ai-fold' }, h('summary', {}, 'Key sentences and hard words'), offBody);

  sheet(isSel ? 'Explain' : 'Understand this page',
    quoteEl, consentBox, waitEl, msgBox, convo, actions, askForm, useGeminiBtn, disc, fallback, offFold);
  onClose?.(() => { if (active === state) stopActive(); });

  let lastAnswer = '';
  let hasAnyAnswer = false;
  let speaking = false;
  let bookCtx = null;
  let ctxPromise = null;
  let turnBusy = false;
  const turns = []; // [{ label, text }]

  const convoText = () => turns.map((t) => (t.label ? t.label + '\n' : '') + t.text).join('\n\n').trim();

  function setBusy(on) {
    turnBusy = on;
    state.busy = on;
    simplerBtn.disabled = on;
    hindiBtn.disabled = on;
    askSend.disabled = on;
    askInput.disabled = on;
  }

  function setNoAnswer(openOffline = true) {
    fallback.hidden = hasAnyAnswer || locked(); // the reading lock keeps other apps away
    if (openOffline && !hasAnyAnswer) offFold.open = true;
  }

  function hideNoAnswer() {
    fallback.hidden = true;
    msgBox.hidden = true;
    disc.hidden = false;
    offFold.open = false;
  }

  function showError(code, retryFn) {
    msgText.textContent = ERR_COPY[code] || ERR_COPY.busy;
    msgBtns.replaceChildren();
    if (code === 'auth' && connectSheet && !locked()) {
      msgBtns.append(h('button', { class: 'btn', onclick: () => { closeSheet(); connectSheet(); } }, 'Connect Drive'));
    } else if (code === 'busy' && retryFn) {
      msgBtns.append(h('button', { class: 'chip', onclick: retryFn }, 'Try again'));
    }
    msgBtns.hidden = !msgBtns.childNodes.length;
    msgBox.hidden = false;
    setNoAnswer(true);
  }

  function toggleSpeak() {
    if (speaking) {
      state.stopSpeak?.();
      return;
    }
    const text = (lastAnswer || convoText()).replace(/^##\s+/gm, '').replace(/\*\*/g, '').replace(/^-\s+/gm, '');
    if (!text) return;
    stopListen?.();
    const sid = 'ai' + Date.now() + Math.random().toString(36).slice(2, 6);
    const prevSpoke = window.__spoke;
    speaking = true;
    readBtn.textContent = 'Stop';
    const done = () => {
      if (!speaking) return;
      speaking = false;
      state.stopSpeak = null;
      if (window.__spoke === handler) window.__spoke = prevSpoke;
      if (alive()) readBtn.textContent = 'Read aloud';
    };
    const handler = (id) => { if (id === sid) done(); };
    state.stopSpeak = () => { window.Native?.hush?.(); done(); };
    window.__spoke = handler;
    if (window.Native?.speak) window.Native.speak(sid, text.slice(0, 3500), 1);
    else done();
  }

  function saveExplainNote() {
    const body = convoText() || lastAnswer;
    if (!body) return;
    savePageNote?.(plainQuote(rawText, 240), body, selRange);
    toast('Saved as a note on this passage');
  }

  async function ensureBookCtx() {
    if (ctx.context) return ctx.context;
    if (bookCtx) return bookCtx;
    if (!ctxPromise) {
      ctxPromise = buildContext(R, S, {
        selText: isSel ? rawText : '',
        selRange,
        curPage,
        signal: ac.signal,
      }).then((c) => { bookCtx = c; return c; }).catch(() => ({
        before: '', after: '', about: '', toc: '', where: clip(`page ${curPage} of ${R?.N || curPage}`, 80), related: [], curText: fullPageTxt,
      }));
    }
    return ctxPromise;
  }

  // Ask one turn (initial explain, simpler, hindi, or follow-up question).
  async function askTurn(mode, question) {
    if (turnBusy || !alive()) return;
    const isFirst = mode === 'explain' && turns.length === 0;
    const prev = mode === 'explain' ? '' : clip(lastAnswer, 4000);
    // Short single-word/phrase selection: enrich the prompt with its containing sentence.
    let qText = question;
    if (isFirst && shortSel && !qText) {
      qText = `What does "${clip(rawText, 60)}" mean here?`;
    }
    if (isFirst && ctx.news && !qText) qText = 'Explain this in simple words: what it means, why it matters, and an example.';
    setBusy(true);
    msgBox.hidden = true;
    useGeminiBtn.hidden = true;

    // In the news a question may be about anything, and its answer may be different tomorrow: never kept.
    const wire = ctx.news && (isFirst || mode === 'ask') ? 'newsask' : (isFirst && shortSel) || mode === 'ask' ? 'ask' : mode; // one word: the question is about the word, not the whole sentence

    // 1. Instant on-device cache check (no network, no gate/drive call).
    const cached = ctx.news ? null : await AI.getCached(S, mode, qText, title, aiText).catch(() => null);
    if (!alive()) return;
    if (cached) {
      hideNoAnswer();
      waitEl.hidden = true;
      const turnEl = appendTurn(mode, question);
      const view = AI.createStreamView(turnEl.body);
      state.view = view;
      view.push(cached.text);
      view.finish();
      state.view = null;
      lastAnswer = cached.text;
      hasAnyAnswer = true;
      turns.push({ label: turnEl.labelText, text: cached.text });
      actions.hidden = false;
      askForm.hidden = false;
      setBusy(false);
      return;
    }

    // 2. Otherwise prepare turn & book context, then stream from Gemini.
    waitEl.hidden = false;
    if (hasAnyAnswer) hideNoAnswer();
    const [c, live] = await Promise.all([ensureBookCtx(), typeof ctx.news === 'function' && wire === 'newsask' ? ctx.news(mode === 'ask' ? qText : rawText, title).catch(() => null) : null]);
    if (!alive()) return;

    // For short selections, send the containing sentence when available so Gemini explains in context.
    let sendText = aiText;
    if (shortSel && isSel) {
      const sent = findSentence(c.curText || fullPageTxt, rawText);
      if (sent) sendText = clip(sent, 6000);
    }

    let turnEl = null, view = null, gotAny = false;
    const ensureTurn = () => {
      if (turnEl) return;
      waitEl.hidden = true;
      hideNoAnswer();
      turnEl = appendTurn(mode, question);
      view = AI.createStreamView(turnEl.body);
      state.view = view;
    };

    try {
      const res = await AI.streamExplain({
        text: sendText,
        before: c.before,
        after: c.after,
        about: [live?.about, c.about].filter(Boolean).join('\n'),
        toc: c.toc,
        where: c.where,
        related: live?.related || c.related,
        title,
        author,
        chapter: chapterTitle,
        mode: wire,
        question: qText,
        prev,
      }, {
        signal: ac.signal,
        onDelta(delta) {
          if (!alive()) return;
          gotAny = true;
          ensureTurn();
          view.push(delta);
        },
      });
      if (!alive()) return;
      ensureTurn();
      const full = view.finish();
      state.view = null;
      lastAnswer = full;
      hasAnyAnswer = true;
      turns.push({ label: turnEl.labelText, text: full });
      actions.hidden = false;
      askForm.hidden = false;
      setBusy(false);
      if (!ctx.news) AI.putCached(S, mode, qText, title, aiText, full, res.left).catch(() => {});
    } catch (e) {
      if (!alive()) return;
      waitEl.hidden = true;
      if (view) {
        const partial = view.finish();
        state.view = null;
        if (partial && partial.trim()) {
          lastAnswer = partial;
          hasAnyAnswer = true;
          turns.push({ label: turnEl.labelText, text: partial });
          actions.hidden = false;
          askForm.hidden = false;
        }
      }
      setBusy(false);
      if (e?.code === 'abort') return;
      showError(e?.code || 'busy', () => {
        if (turnEl && !gotAny) turnEl.wrap.remove();
        askTurn(mode, question);
      });
    }
  }

  function appendTurn(mode, question) {
    const labelText = mode === 'simpler' ? 'Simpler' : mode === 'hindi' ? 'In Hindi' : mode === 'ask' ? question : '';
    const body = h('div', { class: 'ai-ans' });
    const wrap = h('div', { class: 'ai-turn' + (labelText ? ' ai-fu' : '') },
      labelText ? h('div', { class: 'ai-q-lab' }, labelText) : null,
      body);
    convo.append(wrap);
    return { wrap, body, labelText };
  }

  function showConsent() {
    setBusy(false);
    consentBox.replaceChildren(
      h('p', {}, 'To explain, this passage and a little of the book around it are sent to Google’s Gemini. OK?'),
      h('div', { class: 'wrap' },
        h('button', { class: 'btn grow', onclick: () => {
          AI.setConsent(true);
          consentBox.hidden = true;
          startFirst();
        } }, 'OK'),
        h('button', { class: 'btn q grow', onclick: () => {
          AI.setConsent(false);
          consentBox.hidden = true;
          useGeminiBtn.hidden = false;
          setNoAnswer(true);
        } }, 'Not now')));
    consentBox.hidden = false;
    disc.hidden = true;
    setNoAnswer(true);
  }

  async function startFirst() {
    if (!alive()) return;
    consentBox.hidden = true;
    disc.hidden = false;
    await askTurn('explain', '');
  }

  // Decide initial path: cached answer opens instantly even before consent;
  // otherwise first-use question, declined state, or immediate stream.
  (async () => {
    const cached = ctx.news ? null : await AI.getCached(S, 'explain', shortSel ? `What does "${clip(rawText, 60)}" mean here?` : '', title, aiText).catch(() => null);
    if (!alive()) return;
    if (cached) {
      await askTurn('explain', '');
      return;
    }
    const ok = AI.hasConsent();
    if (ok === null) showConsent();
    else if (ok === false) { setBusy(false); useGeminiBtn.hidden = false; disc.hidden = false; setNoAnswer(true); }
    else await startFirst();
  })();

  // Populate offline key sentences, hard words, names/dates and where-this-fits in parallel (non-blocking).
  (async () => {
    let offText = rawText;
    if (isSel && rawText.length < 20) {
      const pt = cleanSel(await pageText().catch(() => ''));
      if (!alive()) return;
      if (pt) offText = pt;
    }
    const [dict, fin] = await getDict().catch(() => [{ lookup: async () => [] }, { term: () => null }]);
    if (!alive()) return;
    const sents = splitSentences(offText);
    const keySents = rankSentences(sents, Math.min(4, Math.max(2, Math.ceil(sents.length / 4))));
    const words = await hardWords(offText, dict, fin);
    if (!alive()) return;
    const facts = extractFacts(sents);
    const prev = !isSel ? cleanSel(await prevText?.().catch(() => '') || '') : '';
    if (!alive()) return;
    const prevKey = prev ? rankSentences(splitSentences(prev), 1)[0]?.s || '' : '';

    const kids = [];
    kids.push(h('div', { class: 'lab' }, 'Key sentences'));
    if (keySents.length) {
      for (const { s } of keySents) {
        kids.push(h('button', { class: 'it', onclick: () => { closeSheet(); highlightQuote?.(s); } }, h('q', {}, s)));
      }
    } else {
      kids.push(h('p', { class: 'dim' }, offText.slice(0, 260)));
    }
    if (words.length) {
      kids.push(h('div', { class: 'lab' }, 'Hard words on this page'));
      for (const w of words) {
        kids.push(h('div', { class: 'it' }, h('b', {}, w.word), w.fin ? h('small', {}, ' · finance') : null, h('br'), h('small', {}, w.def)));
      }
    }
    if (facts.length) {
      kids.push(h('div', { class: 'lab' }, 'Names, dates and figures'));
      for (const f of facts) {
        kids.push(h('div', { class: 'it' }, h('b', {}, f.label), h('br'), h('small', {}, f.sent)));
      }
    }
    if (ch?.t || prevKey) {
      kids.push(h('div', { class: 'lab' }, 'Where this fits'));
      if (ch?.t) kids.push(h('p', { style: 'margin:4px 0' }, h('b', {}, 'Chapter: '), ch.t));
      if (prevKey) kids.push(h('p', { class: 'dim', style: 'margin:4px 0;font-size:14px' }, 'Just before: “' + prevKey + '”'));
    }
    if (savePageNote && !locked()) kids.push(h('button', { class: 'btn q', style: 'width:100%;margin-top:14px', onclick: () => {
      const noteBody = [
        'Key sentences:',
        ...keySents.map((x) => '• ' + x.s),
        ...(words.length ? ['', 'Words:', ...words.map((w) => `• ${w.word}: ${w.def}`)] : []),
      ].join('\n');
      savePageNote?.(keySents[0]?.s || offText.slice(0, 140), noteBody, selRange);
      closeSheet();
      toast('Saved as a note on this page');
    } }, 'Save offline notes'));
    offBody.replaceChildren(...kids);
  })();
}
