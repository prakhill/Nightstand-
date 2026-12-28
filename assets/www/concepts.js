// Concept notebook: every highlight, note and looked-up word of every book, gathered by idea.
// Works without internet: a passage belongs to an idea because of its own words, its book's topic or shelf, or a #tag in the note.
import { categoryOf, topicOf } from './kinds.js';

/* ---------- what belongs where ---------- */
// strong: one of these is enough. weak: two different ones are needed, for they are also everyday words.
const RULES = [
  ['valuation', 'Valuation & Cash Flow',
    'valuations?|intrinsic value|fair value|dcf|discounted cash|discount rate|cash[ -]?flows?|ebitda?|wacc|cost of (?:capital|equity)|terminal value|margin of safety|price[- ]to[- ](?:earnings|book)|p/e|roce|roic|roe|return on (?:capital|equity|invested)|free cash|balance sheets?|book value|working capital|owner earnings|depreciation|amorti[sz]ation|capex|goodwill',
    'earnings|profits?|revenues?|margins?|multiples?|assets?|liabilit(?:y|ies)|debt|equity|accounting|accounts|dividends?|net worth|growth rate'],
  ['macro', 'Macro & Central Banks',
    'central banks?|federal reserve|reserve bank|rbi|ecb|fomc|repo rate|interest rates?|monetary|fiscal|inflation(?:ary)?|deflation|gdp|recessions?|yield curve|quantitative easing|money supply|unemployment|exchange rates?|balance of payments|business cycles?|stagflation|current account|macroeconomics?',
    'econom(?:y|ies|ic)|bonds?|currency|currencies|banks?|credit|liquidity|deficits?|taxes|taxation|trade|treasury|demand|supply|gold standard'],
  ['options', 'Options & Derivatives',
    'derivatives?|call options?|put options?|options? (?:prices?|pricing|traders?|trading|markets?|contracts?|premiums?|chain|strateg(?:y|ies))|strike price|implied volatility|black[- ]scholes|theta|vega|gamma|delta[- ]hedg\\w*|straddles?|strangles?|iron condors?|futures contracts?|open interest|in the money|out of the money|at the money|covered calls?',
    'options?|futures?|volatility|expiry|expiration|hedg(?:e|es|ed|ing)|premiums?|strikes?|delta|spreads?|underlying|arbitrage|leverage'],
  ['risk', 'Risk & Psychology',
    'risk management|position siz\\w+|drawdowns?|loss aversion|cognitive bias\\w*|bias(?:es)?|overconfiden\\w+|heuristics?|risk of ruin|tail risks?|black swans?|prospect theory|behaviou?ral|psycholog\\w+|fear and greed|discipline|kelly criterion|self[- ]control|willpower|stop[- ]loss(?:es)?|subconscious|unconscious',
    'risks?|risky|uncertain\\w*|probabilit\\w+|losses|loss|fear|greed|emotions?|emotional|habits?|minds?|mental|anxiety|confidence|patience|regret|ruin|luck|intuition|decisions?'],
  ['strategy', 'Business & Strategy',
    'competitive advantages?|moats?|business models?|market share|economies of scale|network effects?|entrepreneurs?|start-?ups?|corporate (?:strategy|governance)|pricing power|value chain|supply chain|product[- ]market fit|barriers? to entry|switching costs?|capital allocation|mergers?|acquisitions?|negotiat\\w+',
    'strateg(?:y|ies|ic)|business(?:es)?|compan(?:y|ies)|customers?|competitors?|competition|management|managers?|leaders?|leadership|founders?|brands?|marketing|products?|ceo|industry|industries'],
  ['investing', 'Investing & Markets',
    'investors?|investing|investments?|stock markets?|shareholders?|portfolios?|index funds?|mutual funds?|diversif\\w+|asset allocation|compounding|compound interest|bull markets?|bear markets?|equities|value investing|momentum trad\\w+|technical analysis|traders?|hedge funds?|stock prices?|share prices?|nifty|sensex|mr\\.? market',
    'stocks?|shares|markets?|returns?|trading|trades?|funds?|bonds?|bubbles?|crash(?:es)?|speculat\\w+|prices?|wealth|index|securities|brokers?'],
  ['philosophy', 'Philosophy & Ethics',
    'philosoph\\w+|ethics|ethical|moralit(?:y|ies)|stoic(?:s|ism)?|virtues?|free will|existential\\w*|metaphysic\\w*|epistemolog\\w*|utilitarian\\w*|consciousness|meaning of life|dharma|karma|socrates|plato|aristotle|nietzsche|kant|seneca|epictetus|marcus aurelius',
    'moral|morals|truth|wisdom|soul|justice|freedom|duty|happiness|suffering|reason|death|evil|existence|god'],
  ['history', 'History & Geopolitics',
    'geopolitic\\w*|empires?|world war|cold war|revolutions?|coloni(?:al|alism|es|sts?|sation|zation)|dynast(?:y|ies)|treat(?:y|ies)|foreign policy|imperial\\w*|ancient (?:rome|greece|india|egypt|china)|civili[sz]ations?|medieval|independence movement|diplomac\\w+|sanctions|nato|soviet|mughals?|ottomans?',
    'wars?|centur(?:y|ies)|kings?|queens?|army|armies|military|nations?|borders?|governments?|presidents?|parliament|elections?|democra\\w+|historians?|historical|conquest|battles?'],
  ['science', 'Science & Tech',
    'artificial intelligence|machine learning|neural networks?|algorithms?|quantum|physics|biolog\\w+|chemistry|evolution(?:ary)?|natural selection|genes|genetics?|genomes?|dna|semiconductors?|software|relativity|thermodynamics|molecules?|astronom\\w+|scientific method|programming|neurons?|entropy|robotics?',
    'scien(?:ce|ces|tific|tists?)|technolog(?:y|ies|ical)|computers?|computing|data|experiments?|theor(?:y|ies|em)|energy|cells?|species|machines?|engineer\\w*|internet|chips?|universe|atoms?|mathematic\\w*|equations?|brains?'],
].map(([id, name, s, w]) => ({ id, name, s: new RegExp(`\\b(?:${s})\\b`, 'i'), w: new RegExp(`\\b(?:${w})\\b`, 'gi') }));
const NAME = Object.fromEntries(RULES.map((r) => [r.id, r.name]));

// The names Nightstand itself gives to topics and shelves. Any other name (the reader's own) becomes a concept of its own.
const AT = {};
for (const [id, names] of Object.entries({
  valuation: 'Valuation|Accounting|Corporate finance',
  macro: 'Economics|Macroeconomics|Banking|Trade and policy|Development|Economic history|Microeconomics',
  options: 'Options and trading|Derivatives',
  risk: 'Psychology|Behavioral economics|Cognitive|Behavioral|Psychoanalysis|Habits|Mindfulness',
  strategy: 'Business|Startups|Management|Strategy|Marketing|Operations|Leadership|Negotiation|Founders and leaders',
  investing: 'Finance|Investing|Personal finance|Crypto',
  philosophy: 'Philosophy|Stoicism|Ethics|Existentialism|Eastern|Epistemology|Metaphysics|Logic|Political philosophy',
  history: 'History|Politics|Geopolitics|Indian history|Ancient|Medieval|Modern|World history|Military|Indian polity|Political theory',
  science: 'Science|Technology|Programming and AI|Engineering|Maths|Physics|Biology|Chemistry|Astronomy|Evolution|AI and ML|AI and computing|Algorithms|Software engineering|Probability and statistics|Neuroscience|Hardware and chips',
})) for (const n of names.split('|')) AT['=' + n.toLowerCase()] = id;

const TAG = /(?<![\p{L}\p{N}_&/#=])#(\p{L}[\p{L}\p{M}\p{N}_-]{1,39})/gu;
export const tagsIn = (note) => [...new Set([...String(note || '').matchAll(TAG)].map((m) => m[1].toLowerCase()))];
const cleanTag = (t) => String(t || '').trim().replace(/^#+/, '').replace(/\s+/g, '-').replace(/[^\p{L}\p{M}\p{N}_-]/gu, '').toLowerCase().slice(0, 40);

function conceptsOf(text) {
  const out = [];
  for (const r of RULES) if (r.s.test(text) || new Set((text.match(r.w) || []).map((x) => x.toLowerCase())).size > 1) out.push(r.id);
  return out;
}

// Every saved passage once, newest first. key: its mark id (words: null), so that a tag can be added to it.
function gather({ S, More }) {
  const l = [];
  for (const [key, m] of S.marks) {
    if ((m.t !== 'hl' && m.t !== 'note') || (!m.q && !m.n)) continue; const b = S.books.get(m.book); if (!b) continue;
    const n = m.n || '', kind = /^Finance X-Ray:/.test(n) ? 'xray' : /^Summary:/.test(n) ? 'summary' : m.t === 'hl' ? 'highlight' : 'note';
    l.push({ kind, bookId: m.book, bookTitle: b.title || 'Untitled', p: m.p || 1, o: m.o || 0, quote: m.q || '', note: n, at: m.at || m.updated || 0, key, c: m.c || '' });
  }
  for (const [, v] of More.live('words')) { // a word is kept even when its book has left the library
    const b = S.books.get(v.b);
    l.push({ kind: 'word', bookId: b ? v.b : '', bookTitle: b?.title || 'No longer in the library', p: v.p || 1, o: v.o || 0, quote: v.w || '', note: `${v.d || ''}${v.s ? `\n“${v.s}”` : ''}`, at: v.at || 0, key: null, c: '' });
  }
  return l.sort((a, b) => b.at - a.at);
}

export function buildConceptIndex({ S, More }) {
  const by = new Map(), shelfOf = new Map();
  const put = (id, name, it) => { let e = by.get(id); if (!e) by.set(id, e = { id, name, items: [] }); e.items.push(it); };
  const homes = (id) => { // the ideas a book stands for as a whole
    if (shelfOf.has(id)) return shelfOf.get(id); const b = S.books.get(id), m = new Map();
    for (const n of b ? [topicOf(b), categoryOf(b)] : []) { const k = String(n || '').trim(); if (!k) continue; const x = AT['=' + k.toLowerCase()]; x ? m.set(x, NAME[x]) : m.set('s:' + k.toLowerCase(), k); }
    shelfOf.set(id, m); return m;
  };
  for (const it of gather({ S, More })) {
    const to = new Map(homes(it.bookId)); for (const id of conceptsOf(`${it.quote}\n${it.note}`)) to.set(id, NAME[id]);
    if (it.kind !== 'word') for (const t of tagsIn(it.note)) to.set('t:' + t, '#' + t);
    if (!to.size) to.set('other', 'Everything else');
    for (const [id, name] of to) put(id, name, it);
  }
  return [...by.values()].map((e) => ({ ...e, bookCount: new Set(e.items.map((x) => x.bookId).filter(Boolean)).size }))
    .sort((a, b) => (a.id === 'other') - (b.id === 'other') || b.items.length - a.items.length || b.bookCount - a.bookCount || a.name.localeCompare(b.name));
}

/* ---------- the notebook ---------- */
const KIND = { highlight: 'Highlight', note: 'Note', word: 'Word', xray: 'Finance X-Ray', summary: 'Chapter summary' };
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, STEP = 40;
const asText = (it) => [it.quote ? (it.kind === 'word' ? it.quote : `“${it.quote}”`) : '', it.note, `— ${it.bookTitle}${it.bookId ? `, p. ${it.p}` : ''}`].filter(Boolean).join('\n');

function css() {
  if (document.getElementById('ns-con-css')) return; const s = document.createElement('style'); s.id = 'ns-con-css';
  s.textContent = `.con-pills{margin-top:14px}.con-pills .chip{border:1px solid var(--line);max-width:100%;text-align:left;padding:8px 14px;overflow-wrap:anywhere}.con-pills .chip small{color:var(--dim);font-size:13px}
.con-it q{white-space:pre-wrap}.con-it em{white-space:pre-wrap}.con-meta{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin-top:8px}.con-bk{font-size:13px;padding:3px 9px;border-radius:9px;background:var(--bg);border:1px solid var(--line);max-width:100%;overflow-wrap:anywhere}
.con-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.con-acts .chip{border:1px solid var(--line);font-size:14px}.con-tag{display:flex;gap:8px;margin-top:8px}.con-tag input{flex:1;min-width:0}.con-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px}.con-head b{flex:1 1 100%;font:650 19px/1.25 Literata,serif;overflow-wrap:anywhere}`;
  document.head.append(s);
}

export function renderConceptNotebook(ctx, containerEl) {
  const { S, More, h, closeSheet, openBook, copy, toast } = ctx; css();
  let index = buildConceptIndex(ctx), open = '', shown = STEP, timer = 0;
  const every = () => [...new Set(index.flatMap((c) => c.items))].sort((a, b) => b.at - a.at);
  const box = h('input', { type: 'search', placeholder: 'Search ideas, quotes, notes or #tags', 'aria-label': 'Search ideas, quotes, notes or tags', enterKeyHint: 'search', style: 'margin-top:12px', oninput: () => { clearTimeout(timer); timer = setTimeout(() => { shown = STEP; draw(); }, 140); } }), out = h('div');
  containerEl.replaceChildren(box, out);

  const enter = (id) => { open = id; shown = STEP; box.value = ''; ctx.setBack?.(id ? () => enter('') : null); draw(); const sh = containerEl.closest('#sheet'); if (sh) sh.scrollTop = 0; };
  const pill = (c) => h('button', { class: 'chip', onclick: () => enter(c.id) }, c.name, h('small', {}, ` · ${many(c.items.length, 'note')}${c.bookCount ? ` · ${many(c.bookCount, 'book')}` : ''}`));

  const tagRow = (it) => {
    const i = h('input', { type: 'text', placeholder: 'A tag, like patience', 'aria-label': 'Tag for this note', autocapitalize: 'off', maxLength: 41 });
    const f = h('form', { class: 'con-tag', hidden: true, onsubmit: async (e) => {
      e.preventDefault(); const t = cleanTag(i.value), m = S.marks.get(it.key); if (!m) return toast('That note is no longer there');
      if (t.length < 2 || !/^\p{L}/u.test(t)) return toast('A tag starts with a letter and has at least two');
      if (!tagsIn(m.n).includes(t)) await S.save('marks', it.key, { ...m, n: `${m.n || ''}${m.n ? ' ' : ''}#${t}` });
      ctx.paintMarks?.(); index = buildConceptIndex(ctx); if (box.isConnected) draw(); toast(`Added #${t}`);
    } }, i, h('button', { class: 'chip', type: 'submit' }, 'Add'));
    return { f, show: () => { f.hidden = !f.hidden; if (!f.hidden) i.focus(); } };
  };
  const row = (it) => {
    const long = it.note.length > 700, note = it.note ? h('em', {}, long ? it.note.slice(0, 700) + '…' : it.note) : null, tag = it.key ? tagRow(it) : null;
    const all = long ? h('button', { class: 'chip', onclick: () => { note.textContent = it.note; all.remove(); } }, 'Show all') : null;
    return h('div', { class: 'it con-it ' + it.c }, it.quote ? (it.kind === 'word' ? h('b', {}, it.quote) : h('q', {}, it.quote)) : null, note,
      h('div', { class: 'con-meta' }, h('span', { class: 'con-bk' }, it.bookTitle), h('small', {}, `${KIND[it.kind]}${it.bookId ? `, page ${it.p}` : ''}`)),
      h('div', { class: 'con-acts' }, it.bookId ? h('button', { class: 'chip', onclick: () => { if (!S.books.has(it.bookId)) return toast('That book is no longer in the library'); closeSheet(); openBook(it.bookId, { p: it.p, o: it.o }); } }, 'Open page') : null, tag ? h('button', { class: 'chip', onclick: tag.show }, 'Add #tag') : null, all), tag?.f);
  };
  const rows = (l) => [...l.slice(0, shown).map(row), ...(l.length > shown ? [h('button', { class: 'chip', style: 'margin-top:14px', onclick: () => { shown += STEP; draw(); } }, `Show more, ${l.length - shown} left`)] : [])];
  const copyAll = (l) => h('button', { class: 'chip', onclick: () => copy(l.map(asText).join('\n\n')) }, 'Copy all');
  const find = (l, q) => { const w = q.split(/\s+/); return l.filter((it) => { const t = `${it.quote}\n${it.note}\n${it.bookTitle}`.toLowerCase(); return w.every((x) => t.includes(x)); }); };
  const lab = (t) => h('div', { class: 'lab' }, t), dim = (t) => h('p', { class: 'dim' }, t);

  function draw() {
    const q = box.value.trim().toLowerCase(), c = index.find((x) => x.id === open);
    if (c) {
      const l = q ? find(c.items, q) : c.items;
      return out.replaceChildren(h('div', { class: 'con-head' }, h('b', {}, c.name), h('small', { class: 'dim', style: 'flex:1 1 100%' }, `${many(l.length, 'note')} from ${many(new Set(l.map((x) => x.bookId).filter(Boolean)).size, 'book')}`), h('button', { class: 'chip', onclick: () => enter('') }, '← All ideas'), ...(l.length ? [copyAll(l)] : [])), ...(l.length ? rows(l) : [dim('Nothing found here.')]));
    }
    open = '';
    if (!index.length) return out.replaceChildren(dim('Highlight a passage, write a note or look up a word while you read. It will be sorted by idea here, across all your books.'));
    if (q) {
      const names = index.filter((x) => x.name.toLowerCase().includes(q)), l = find(every(), q);
      return out.replaceChildren(...(names.length ? [lab('Ideas'), h('div', { class: 'wrap con-pills', style: 'margin-top:0' }, ...names.map(pill))] : []), ...(l.length ? [h('div', { class: 'con-head' }, h('span', { class: 'grow dim' }, many(l.length, 'note')), copyAll(l)), ...rows(l)] : names.length ? [] : [dim('Nothing found.')]));
    }
    const tags = index.filter((x) => x.id.startsWith('t:')), rest = index.filter((x) => !x.id.startsWith('t:'));
    out.replaceChildren(h('div', { class: 'wrap con-pills' }, ...rest.map(pill)), ...(tags.length ? [lab('Your tags'), h('div', { class: 'wrap con-pills', style: 'margin-top:0' }, ...tags.map(pill))] : [h('p', { class: 'dim', style: 'font-size:14px' }, 'Write a #tag in any note, and it gets its own place here.')]));
  }
  draw();
}

export function openConceptSheet(ctx) {
  const el = ctx.h('div'); ctx.sheet('Notes by idea', el); renderConceptNotebook(ctx, el);
}
