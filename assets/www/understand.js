// Offline "Understand this page" sheet: key sentences, hard words + finance terms, names/dates/figures,
// where this fits, save as note, and opt-in "Explain it simply with AI" (Ask Gemini / Other app / Copy).
const STOP = new Set('a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves one two three also may might must would shall like well even much many still back even way make made take took come came see saw know knew get got give gave go went say said think thought time year people day man woman child world life hand part place case week company system program question work government number night point home water room mother area money story fact month lot right study book eye job word business issue side kind head house service friend father power hour game line end member law car city community name president team minute idea kid body information nothing ago lead social understand whether watch together follow around parent only stop face anything create public already speak others read level allow add office spend door health person art sure such war history party within grow result open change morning walk reason low win research girl guy early food before moment himself air teacher force offer'.split(' '));
const CUE = /\b(therefore|however|thus|hence|consequently|importantly|crucially|in short|in summary|the key|the main|means that|shows that|proves that|because|in contrast|on the other hand|remember|principle|conclusion|ultimately|essentially)\b/i;

function splitSentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 24 && s.length <= 420 && !/[•▪◦‣]/.test(s)) // a run-together list is no sentence;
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
      const sense = entries?.[0]?.[1], first = Array.isArray(sense) ? sense[0] : sense || ''; // [kind of word, [meaning, example, similar words], …]
      if (first && !seen.has(head)) {
        seen.add(head);
        out.push({ word: head, def: String(first).slice(0, 140) });
      }
    }
  }
  return out.slice(0, 8);
}

export async function openUnderstand(ctx, selectedText = '') {
  const { R, S, h, sheet, closeSheet, toast, copy, getDict, chapter, pageText, prevText, highlightQuote, savePageNote } = ctx;
  const rawText = (selectedText || await pageText() || '').trim();
  if (rawText.length < 20) {
    sheet('Understand this page',
      h('p', {}, 'This page is a picture — read its words first (tap the page or open the menu) to understand it.'),
      h('button', { class: 'btn', style: 'width:100%;margin-top:12px', onclick: closeSheet }, 'Close'));
    return;
  }

  const [dict, fin] = await getDict();
  const sents = splitSentences(rawText);
  const keySents = rankSentences(sents, Math.min(4, Math.max(2, Math.ceil(sents.length / 4))));
  const words = await hardWords(rawText, dict, fin);
  const facts = extractFacts(sents);
  const ch = chapter?.();
  const prev = !selectedText ? (await prevText?.() || '') : '';
  const prevKey = prev ? rankSentences(splitSentences(prev), 1)[0]?.s || '' : '';

  const b = S.books.get(R.id);
  const title = b?.title || 'This page';
  const prompt = `Explain this ${selectedText ? 'passage' : 'page'} from "${title}" in simple words. Give:\n1. The main idea\n2. One concrete example\n3. What to remember\n\n${rawText.slice(0, 6000)}`;

  const kids = [];

  // 1. Key sentences (honestly labeled, exact quotes, tap to show on page)
  kids.push(h('div', { class: 'lab' }, 'Key sentences'));
  if (keySents.length) {
    for (const { s } of keySents) {
      kids.push(h('button', { class: 'it', onclick: () => { closeSheet(); highlightQuote?.(s); } }, h('q', {}, s)));
    }
  } else {
    kids.push(h('p', { class: 'dim' }, rawText.slice(0, 260)));
  }

  // 2. Hard words & finance terms
  if (words.length) {
    kids.push(h('div', { class: 'lab' }, 'Hard words on this page'));
    for (const w of words) {
      kids.push(h('div', { class: 'it' }, h('b', {}, w.word), w.fin ? h('small', {}, ' · finance') : null, h('br'), h('small', {}, w.def)));
    }
  }

  // 3. Names, dates and figures (only when present)
  if (facts.length) {
    kids.push(h('div', { class: 'lab' }, 'Names, dates and figures'));
    for (const f of facts) {
      kids.push(h('div', { class: 'it' }, h('b', {}, f.label), h('br'), h('small', {}, f.sent)));
    }
  }

  // 4. Where this fits
  if (ch?.t || prevKey) {
    kids.push(h('div', { class: 'lab' }, 'Where this fits'));
    if (ch?.t) kids.push(h('p', { style: 'margin:4px 0' }, h('b', {}, 'Chapter: '), ch.t));
    if (prevKey) kids.push(h('p', { class: 'dim', style: 'margin:4px 0;font-size:14px' }, 'Just before: “' + prevKey + '”'));
  }

  // Save as note
  kids.push(h('button', { class: 'btn q', style: 'width:100%;margin-top:14px', onclick: () => {
    const noteBody = [
      'Key sentences:',
      ...keySents.map((x) => '• ' + x.s),
      ...(words.length ? ['', 'Words:', ...words.map((w) => `• ${w.word}: ${w.def}`)] : []),
    ].join('\n');
    savePageNote?.(keySents[0]?.s || rawText.slice(0, 140), noteBody);
    closeSheet();
    toast('Saved as a note on this page');
  } }, 'Save as note'));

  // 5. Explain it simply with AI (strictly on tap)
  kids.push(h('div', { class: 'lab' }, 'Explain it simply with AI'));
  kids.push(h('p', { class: 'dim', style: 'font-size:13px;margin:0 0 10px' }, 'Only when you tap a button below, this page’s text goes to that app.'));
  kids.push(h('div', { class: 'wrap' },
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

  sheet(selectedText ? 'Understand selection' : 'Understand this page', ...kids);
}
