// The small helpers around reading: word list, chapter summaries, companies, followed writers, one idea across all books, notes as a PDF, marks in lessons.
// Lists that travel between devices are kept as { items: { key: { ..., at, x? } } }: the newest entry wins, x means removed.
import { S } from './store.js';

export const items = (n) => S.marks.get('cfg-' + n)?.items || {};
export const live = (n) => Object.entries(items(n)).filter(([, v]) => v && !v.x);
export const setItem = (n, k, v) => { const all = { ...items(n), [k]: { ...v, at: Math.max(Date.now(), (own(items(n), k)?.at || 0) + 1) } }; /* later than what it replaces, even on a slow clock */ return S.save('marks', 'cfg-' + n, { t: 'cfg', book: '-', items: n === 'newsread' ? trimRead(all) : all }); };
export const dropItem = (n, k) => setItem(n, k, { x: 1 });
export const LISTS = ['words', 'lesson', 'feeds', 'watch', 'recall', 'col', 'quiz', 'newsread'];
const own = (o, k) => Object.hasOwn(o, k) ? o[k] : null; // a word like "constructor" is a word, not a part of the list itself
const newer = (a, b) => !a ? b : !b ? a : (a.at || 0) !== (b.at || 0) ? ((a.at || 0) > (b.at || 0) ? a : b) : (JSON.stringify(a) >= JSON.stringify(b) ? a : b);
export const joinItems = (a = {}, b = {}) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== '__proto__') o[k] = newer(own(a, k), own(b, k)); return o; };
// which news stories are read travels too, but only the newest 800 marks are kept (trimmed after every merge, or an old one would come back from Drive)
export const NEWSREAD_MAX = 800;
export const trimRead = (o) => { const e = Object.entries(o); return e.length <= NEWSREAD_MAX ? o : Object.fromEntries(e.sort((a, b) => (b[1].at || 0) - (a[1].at || 0) || (a[0] < b[0] ? -1 : 1)).slice(0, NEWSREAD_MAX)); };
export const joinList = (n, a, b) => n === 'newsread' ? trimRead(joinItems(a, b)) : joinItems(a, b);
// the news edition: Finance (india + global) and each commodity tab carry their own time of fetching, and the newest one wins on its own
const newsPart = (a, b) => !a?.at ? b : !b?.at ? a : a.at !== b.at ? (a.at > b.at ? a : b) : (JSON.stringify(a) >= JSON.stringify(b) ? a : b);
export const joinNews = (a, b) => {
  const fin = (x) => x?.at ? { day: x.day, at: x.at, india: x.india || [], global: x.global || [] } : null, f = newsPart(fin(a), fin(b)) || { day: '', at: 0, india: [], global: [] }, tabs = {};
  for (const k of [...new Set([...Object.keys(a?.tabs || {}), ...Object.keys(b?.tabs || {})])].sort()) { const t = newsPart(a?.tabs?.[k], b?.tabs?.[k]); if (t?.at) tabs[k] = { day: t.day, at: t.at, items: t.items || [] }; }
  return { day: f.day, at: f.at, india: f.india, global: f.global, tabs };
};

const web = async (u) => { const r = await fetch('/_web?max=6000000&u=' + encodeURIComponent(u)).catch(() => null); if (!r?.ok) throw { code: navigator.onLine === false ? 'offline' : 'web' }; return new TextDecoder().decode(await r.arrayBuffer()); };
const oops = (e) => ({ offline: 'There is no internet right now.', auth: 'Connect Google Drive first: it is also the key to the explanations.', limit: 'The free limit for today is used up. It works again tomorrow.', unavailable: 'This needs the Android app.' }[e?.code] || 'That did not work just now. Try again in a minute.');

/* ---------- word list ---------- */
export const sentence = (text, i, len) => {
  let a = i, z = i + len; while (a > 0 && i - a < 220 && !/[.!?]\s/.test(text.slice(a - 2, a))) a--; while (z < text.length && z - i < 260 && !/[.!?]/.test(text[z - 1])) z++;
  return text.slice(a, z).replace(/\s+/g, ' ').trim();
};
export function keepWord(w, d, s, book, p, o) {
  const k = w.toLowerCase(), old = own(items('words'), k); if (!d || k.length < 2 || k.length > 60) return;
  if (old && !old.x && old.s === s) return; const all = live('words'); if (all.length >= 1500 && !old) return;
  setItem('words', k, { w, d: d.slice(0, 200), s: s.slice(0, 300), b: book, p, o, n: old && !old.x ? (old.n || 1) + 1 : 1 });
}
export function wordSheet(c) {
  const { h, sheet, closeSheet } = c, box = h('input', { type: 'search', placeholder: 'Search your words', 'aria-label': 'Search your words', style: 'margin-top:12px', oninput: () => draw() }), out = h('div');
  const draw = () => {
    const q = box.value.trim().toLowerCase(), l = live('words').filter(([k, v]) => (k + ' ' + v.d + ' ' + v.s).toLowerCase().includes(q)).sort((a, b) => b[1].at - a[1].at);
    out.replaceChildren(...l.slice(0, 200).map(([k, v]) => h('div', { class: 'it' }, h('button', { style: 'width:100%;text-align:left', onclick: () => { if (!S.books.has(v.b)) return c.toast('That book is not in the library'); closeSheet(); c.goTo(v.b, v.p, v.o); } }, h('b', {}, v.w), h('p', { style: 'margin:4px 0' }, v.d), h('em', {}, v.s), h('small', {}, S.books.has(v.b) ? ` ${S.books.get(v.b).title}, page ${v.p}` : '')), h('button', { class: 'dim', style: 'min-height:44px;text-decoration:underline', onclick: () => { dropItem('words', k); draw(); } }, 'Remove'))), ...(l.length ? [] : [h('p', { class: 'dim' }, q ? 'Nothing found.' : 'Hold a word while you read. Every word whose meaning you look at is kept here, with its sentence.')]));
  };
  sheet('Words you looked up', box, out); draw();
}

/* ---------- five lines after each chapter ---------- */
const tocOf = (R) => { const top = R.toc.filter((t) => !t.d); return top.length >= 4 ? (top.some((t) => /^(part|book)\b/i.test(t.t.trim())) ? R.toc.filter((t) => (t.d || 0) <= 1) : top) : R.toc; };
export function chapterAt(R, p = R.pos.p) { const l = tocOf(R), i = l.findLastIndex((t) => t.p <= p); if (i < 0) return null; return { t: l[i].t, a: l[i].p, z: (l.find((t) => t.p > l[i].p)?.p || R.N + 1) - 1 }; }
export async function chapterText(x, a, z) {
  const n = z - a + 1, k = Math.min(n, 12), ps = [...new Set(Array.from({ length: k }, (_, i) => a + Math.round(i * (n - 1) / Math.max(1, k - 1))))], each = [];
  for (const p of ps) each.push(((await x.raw(p).catch(() => null))?.text || '').replace(/\s+/g, ' ').trim());
  const all = each.join(' '); if (all.length <= 8600) return { text: all, whole: n === ps.length };
  const cut = Math.floor(8600 / ps.length); return { text: each.map((t) => t.slice(0, cut)).join(' … '), whole: false };
}
const making = new Set();
export async function summarise(c, ch, quiet) {
  const { R } = c, id = R.id, x = R.x, b = S.books.get(id), k = `${id}/sum${ch.a}`; if (!b || making.has(k)) return; making.add(k);
  try {
    const { text, whole } = await chapterText(x, ch.a, ch.z); if (text.length < 400) throw { code: 'short' };
    const { streamExplain } = await import('./ai.js'), rest = text.slice(6000), related = []; for (let i = 0; i < rest.length && related.length < 4; i += 690) related.push(rest.slice(i, i + 690));
    const r = await streamExplain({ mode: 'ask', title: b.title, author: b.author || '', chapter: ch.t, text: text.slice(0, 6000), related, question: 'Sum up this whole chapter in exactly five short lines. Start every line with "- ". Simple words, only what is in the text, in the order it comes.' });
    const lines = r.text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 5); if (!lines.length) throw { code: 'busy' };
    if (!S.books.has(id)) return; const n = `Summary: ${ch.t}\n` + lines.map((l) => '- ' + l).join('\n') + (whole ? '' : '\n(Made from parts spread over the chapter.)');
    await S.save('marks', k, { t: 'note', book: id, p: ch.a, o: 0, n, at: Date.now() }); if (quiet) c.toast('Summary of the chapter saved in Notes'); return n;
  } finally { making.delete(k); }
}
let seen = null;
export function watchChapter(c) { // called at every new page: a chapter read to its end is summed up by itself, once allowed
  const { R } = c; if (!R.id || !R.x || !R.toc?.length) return; const ch = chapterAt(R); if (!ch) return; const was = seen;
  if (was?.id === R.id && was.ch.a === ch.a) { was.far = Math.max(was.far, R.pos.p); return; } seen = { id: R.id, ch, at: Date.now(), far: R.pos.p };
  if (was?.id !== R.id || was.ch.z + 1 !== ch.a || Date.now() - was.at < 90000 || was.ch.z - was.ch.a < 2 || was.far < was.ch.z - 1) return; // read to its end, not jumped over
  const k = `${R.id}/sum${was.ch.a}`; if (S.marks.has(k) || S.gone.has('marks/' + k) || navigator.onLine === false || localStorage.getItem('ns-ai-ok') !== '1' || localStorage.getItem('ns-sums') === 'no') return;
  summarise(c, was.ch, true).catch(() => { /* the button in Notes does it later */ });
}
export async function summarySheet(c) {
  const { h, sheet, R } = c, AI = await import('./ai.js'), ch = chapterAt(R) || { t: 'The last pages', a: Math.max(1, R.pos.p - 14), z: R.pos.p }, k = `${R.id}/sum${ch.a}`, old = S.marks.get(k);
  const auto = () => h('button', { class: 'chip', style: 'margin-top:14px', onclick: (e) => { const on = localStorage.getItem('ns-sums') === 'no'; localStorage.setItem('ns-sums', on ? 'yes' : 'no'); e.target.textContent = label(); } }, label()), label = () => 'After every chapter by itself: ' + (localStorage.getItem('ns-sums') === 'no' ? 'off' : 'on');
  const show = (n) => sheet('Chapter summary', ...n.split('\n').map((l, i) => h(i ? 'p' : 'b', {}, l)), h('p', { class: 'dim' }, 'Saved in Notes. Written by Gemini, so check anything important.'), auto());
  const go = async () => { sheet('Chapter summary', h('p', { role: 'status' }, `Reading “${ch.t}”…`)); try { const n = await summarise(c, ch); if (n) show(n); } catch (e) { sheet('Chapter summary', h('p', {}, e?.code === 'short' ? 'There is too little text in this chapter to sum up.' : oops(e)), h('button', { class: 'btn', onclick: go }, 'Try again')); } };
  if (old?.n) return show(old.n); if (AI.hasConsent() === true) return go();
  sheet('Chapter summary', h('p', {}, 'To write the summary, the text of this chapter is sent to Google Gemini. After that, each chapter you finish gets one by itself.'), h('button', { class: 'btn', style: 'width:100%', onclick: () => { AI.setConsent(true); go(); } }, 'Allow and write it'));
}

/* ---------- a company: what it does and its share price ---------- */
const PLAIN = new Set('The This That These Those There Then They Their When Where What Which Who Why How And But For From With Without Into After Before While Because However Although If In On At It Its As An Of To By Or So We You He She His Her Our Your My Not No Yes All Some Many Most One Two Chapter Figure Table Page Part'.split(' '));
export const maybeCompany = (w) => { const t = w.trim().replace(/['’]s$/, ''); return /^\p{Lu}/u.test(t) && t.split(/\s+/).length <= 5 && t.length > 1 && t.length < 50 && !PLAIN.has(t) ? t : ''; };
export async function company(name) {
  const flat = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), bare = (s) => flat(String(s || '').replace(/\(.*?\)/g, '')).replace(/^the | (limited|ltd|inc|incorporated|corp|corporation|company|co|plc|ag|sa|se|nv|group|holdings?)\b.*$/g, '').trim(), key = flat(name).split(' ')[0], j = JSON.parse(await web(`https://query1.finance.yahoo.com/v1/finance/search?quotesCount=8&newsCount=0&q=${encodeURIComponent(name)}`));
  const l = (j.quotes || []).filter((q) => q.quoteType === 'EQUITY' && (flat(q.longname || q.shortname).split(' ').includes(key) || flat(q.symbol).split(' ')[0] === key)); if (!l.length) return null;
  const same = l.filter((q) => flat(q.longname) === flat(l[0].longname)), q = same.find((x) => /\.NS$/.test(x.symbol)) || same.find((x) => /\.BO$/.test(x.symbol)) || l[0], full = q.longname || q.shortname, o = { name: full, sym: q.symbol, at: q.exchDisp || '', does: q.industryDisp || q.sectorDisp || '' };
  const [m, about] = await Promise.all([
    web(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(q.symbol)}?range=1d&interval=1d`).then((t) => JSON.parse(t).chart.result[0].meta).catch(() => null),
    web(`https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=6&prop=extracts&exintro=1&explaintext=1&exsentences=3&exlimit=6&gsrsearch=${encodeURIComponent(bare(full) + ' company')}`).then((t) => { const l = Object.values(JSON.parse(t).query.pages).sort((a, b) => (a.index || 0) - (b.index || 0)), n = bare(full); return l.find((x) => bare(x.title) === n) || l.find((x) => bare(name) === bare(x.title)) || l.find((x) => bare(x.title).startsWith(n)) || l[0]; }).catch(() => null)]);
  if (about && flat(about.title).split(' ').includes(key)) o.about = about.extract;
  if (m && Number.isFinite(m.regularMarketPrice)) { const was = m.chartPreviousClose || m.previousClose; Object.assign(o, { price: m.regularMarketPrice, cur: m.currency, when: (m.regularMarketTime || 0) * 1000, hi: m.fiftyTwoWeekHigh, lo: m.fiftyTwoWeekLow, move: was ? (m.regularMarketPrice / was - 1) * 100 : null }); }
  return o;
}
export async function companySheet(c, name) {
  const { h, sheet } = c; sheet(name, h('p', { role: 'status' }, 'Looking it up…')); const title = document.querySelector('#sheet [role=status]'), still = () => title?.isConnected; let o = null;
  try { o = await company(name); } catch (e) { if (still()) sheet(name, h('p', {}, oops(e)), h('button', { class: 'btn', onclick: () => companySheet(c, name) }, 'Try again')); return; } if (!still()) return;
  if (!o) return sheet(name, h('p', {}, 'No company with this name is listed on a stock exchange.'));
  const f = (v) => { try { return v.toLocaleString(o.cur === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: o.cur }); } catch { return `${v} ${o.cur || ''}`; } };
  sheet(o.name, h('p', {}, o.about || (o.does ? `Works in: ${o.does}.` : 'No description found.')), o.price != null ? h('p', { style: 'font-size:26px;margin:14px 0 2px' }, f(o.price)) : h('p', {}, 'The share price could not be read just now.'), o.move != null ? h('p', { style: `margin:0;color:${o.move < 0 ? 'var(--bad,#b3392c)' : '#2f7d4f'}` }, `${o.move < 0 ? '▼' : '▲'} ${Math.abs(o.move).toFixed(2)}% against the day before`) : null,
    o.price != null && o.hi ? h('p', { class: 'dim' }, `Last 12 months: from ${f(o.lo)} to ${f(o.hi)}`) : null, h('p', { class: 'dim', style: 'font-size:13px' }, `${o.sym}${o.at ? ', ' + o.at : ''}${o.when ? ', price of ' + new Date(o.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''}. From Yahoo Finance and Wikipedia. Prices can be late.`));
}

/* ---------- writers you follow ---------- */
export function feedOf(t) {
  let s = String(t || '').trim(); if (!s) return null; const at = s.match(/substack\.com\/@([\w-]+)/i) || s.match(/^@([\w-]+)$/); if (at) return `https://${at[1].toLowerCase()}.substack.com/feed`;
  if (/^[\w-]+$/.test(s)) return `https://${s.toLowerCase()}.substack.com/feed`; try { const u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); return u.hostname.includes('.') ? (/(feed|rss|\.xml)\/?$/i.test(u.pathname) ? 'https://' + u.host + u.pathname + u.search : 'https://' + u.host + '/feed') : null; } catch { return null; }
}
export async function readFeed(u) {
  const d = new DOMParser().parseFromString((await web(u)).replace(/^\s+/, ''), 'text/xml'), g = (e, n) => [...e.children].find((x) => x.localName === n)?.textContent.trim() || ''; if (d.querySelector('parsererror')) throw { code: 'nofeed' };
  const ch = d.querySelector('channel') || d.documentElement, posts = [...d.querySelectorAll('item,entry')].map((e) => ({ link: g(e, 'link') || [...e.children].find((x) => x.localName === 'link')?.getAttribute('href') || '', title: g(e, 'title'), at: Date.parse(g(e, 'pubDate') || g(e, 'published') || g(e, 'updated')) || 0 })).filter((x) => /^https:\/\//.test(x.link) && x.at).sort((a, b) => a.at - b.at);
  if (!posts.length) throw { code: 'nofeed' }; return { name: g(ch, 'title') || new URL(u).host, posts };
}
let looking = null;
export function checkFeeds(c, now) { // at most every 3 hours, and never twice at once
  const last = +localStorage.getItem('ns-feeds-at') || 0; if (looking) return looking; if (!live('feeds').length || navigator.onLine === false || (!now && Date.now() - last < 3 * 36e5)) return Promise.resolve(0);
  return looking = (async () => {
    let n = 0, who = ''; const { article, tidy } = await import('./article.js');
    for (const [k, f] of live('feeds')) try {
      const { posts } = await readFeed(f.u); for (const p of posts.filter((x) => x.at > (f.last || 0)).slice(-4)) {
        if (!items('feeds')[k] || items('feeds')[k].x) break; const link = tidy(p.link);
        if (![...S.books.values()].some((b) => b.web === link)) { let a; try { a = await article(link); } catch (e) { if (e?.code !== 'article') throw e; await setItem('feeds', k, { ...items('feeds')[k], last: p.at }); continue; } /* a podcast or a video: nothing to read, go on to the next */ const r = await c.openFile({ ...await c.File.hold(a.blob, a.name), web: a.web, site: a.site }, 'many'); if (r?.newId) { n++; who = f.name; if (a.partial) { const b = S.books.get(r.newId); b.part = 1; await S.save0('books', r.newId, b, true); } } }
        await setItem('feeds', k, { ...items('feeds')[k], last: p.at });
      }
    } catch (e) { console.info('feed', k, e?.code || e?.message); }
    try { localStorage.setItem('ns-feeds-at', Date.now()); } catch { /* fine */ }
    if (n) { if (!c.R.id) c.library(true); c.syncSoon(); c.toast(n === 1 ? `New from ${who}` : `${n} new posts from writers you follow`); } return n;
  })().finally(() => { looking = null; });
}
export async function follow(c, t) {
  const u = feedOf(t); if (!u) throw { code: 'nofeed' }; const { name, posts } = await readFeed(u), k = new URL(u).host + (/^\/feed\/?$/.test(new URL(u).pathname) ? '' : new URL(u).pathname), old = items('feeds')[k];
  if (old && !old.x) return name; await setItem('feeds', k, { u, name: name.slice(0, 80), last: posts.at(-3)?.at || 0 }); return name; // the two newest posts come along at once
}
export function feedSheet(c) {
  const { h, sheet } = c, st = h('p', { class: 'dim', role: 'status' }), i = h('input', { type: 'text', placeholder: 'Name or address, like astralcodexten', 'aria-label': 'Substack name or address', autocapitalize: 'off', style: 'margin-top:12px' });
  const add = h('button', { class: 'btn', style: 'width:100%;margin-top:10px', onclick: async () => { if (!i.value.trim()) return; add.disabled = true; st.textContent = 'Looking for it…'; try { const n = await follow(c, i.value); st.textContent = `Following ${n}. Getting the newest posts…`; await checkFeeds(c, true); feedSheet(c); } catch (e) { st.textContent = e?.code === 'offline' ? oops(e) : 'No posts found there. Paste the address of the blog.'; add.disabled = false; } } }, 'Follow');
  sheet('Writers you follow', h('p', { class: 'dim' }, 'Their new posts come into your library by themselves whenever you open Nightstand. Works with Substack and most blogs.'), i, add, st, ...live('feeds').map(([k, f]) => h('div', { class: 'it row' }, h('span', { class: 'grow' }, f.name, h('br'), h('small', {}, k)), h('button', { class: 'chip', onclick: () => { dropItem('feeds', k); feedSheet(c); } }, 'Stop'))), live('feeds').length ? h('button', { class: 'btn q', style: 'width:100%;margin-top:14px', onclick: async (e) => { e.target.textContent = 'Looking…'; const n = await checkFeeds(c, true); e.target.textContent = n ? `${n} new` : 'Nothing new'; } }, 'Look for new posts now') : null);
}

/* ---------- one idea across all books ---------- */
const STOP = new Set('about above after again against also always among another because been before being between both cannot could does doing down during each either enough even ever every first from further gets give given goes good great have having here himself herself however into itself just know least less like little made make makes many might more most much must myself never nothing often only other others ourselves over people perhaps quite rather really said same says should since some something still such take than that their them themselves then there these they thing things think this those though three through time under until upon very want well were what when where whether which while whole whom whose will with within without world would years your page chapter summary parts spread'.split(' '));
export const stem = (w) => { const s = w.toLowerCase(); return (s.length > 5 ? s.replace(/ies$/, 'y').replace(/(ingly|edly|ing|ed|ly|es|s)$/, '') : s.replace(/(\w{3,})s$/, '$1')).replace(/(\w{3,})e$/, '$1'); };
const wordsOf = (t) => (t.match(/\p{L}{4,}/gu) || []);
export const allNotes = () => [...[...S.marks].filter(([, m]) => (m.t === 'hl' || m.t === 'note') && S.books.has(m.book) && (m.q || m.n)).map(([k, m]) => ({ k, m, src: m.book, title: S.books.get(m.book).title, text: `${m.q || ''} ${m.n || ''}` })), ...live('lesson').map(([k, v]) => ({ k, m: { q: v.q, c: v.c, at: v.at }, lesson: v.l, src: 'course', title: 'Course: ' + (v.t || 'lesson'), text: v.q }))];
export function ideas(notes) {
  const by = new Map(); for (const n of notes) for (const w of new Set(wordsOf(n.text).map((x) => x.toLowerCase()))) { if (STOP.has(w)) continue; const s = stem(w), e = by.get(s) || by.set(s, { w, n: 0, src: new Set() }).get(s); if (w.length < e.w.length) e.w = w; e.n++; e.src.add(n.src); }
  return [...by.values()].filter((e) => e.src.size > 1).sort((a, b) => b.src.size - a.src.size || b.n - a.n).slice(0, 14).map((e) => e.w);
}
export const about = (notes, q) => { const l = (q.match(/[\p{L}\p{N}]+/gu) || []).map(stem); return l.length ? notes.filter((n) => { const t = (n.text.match(/[\p{L}\p{N}]+/gu) || []).map(stem); return l.every((w) => t.some((x) => x === w || (w.length > 3 && x.startsWith(w)))); }) : []; };
export function ideaSheet(c, q = '') {
  const { h, sheet, closeSheet } = c, notes = allNotes(), out = h('div'), top = ideas(notes), box = h('input', { type: 'search', value: q, placeholder: 'An idea, like risk or free will', 'aria-label': 'Idea', enterKeyHint: 'search', style: 'margin-top:12px', oninput: () => draw() });
  const row = (n) => h('button', { class: 'it ' + (n.m.c || ''), onclick: () => { closeSheet(); n.lesson ? c.goLesson(n.lesson) : c.goTo(n.m.book, n.m.p, n.m.o); } }, n.m.q ? h('q', {}, n.m.q.slice(0, 400)) : null, n.m.n ? h('em', { style: 'white-space:pre-wrap' }, n.m.n) : null, n.m.p ? h('small', {}, 'Page ' + n.m.p) : null);
  const list = (l) => { const g = Map.groupBy ? Map.groupBy(l, (n) => n.title) : l.reduce((m, n) => m.set(n.title, [...(m.get(n.title) || []), n]), new Map()); return [...g].flatMap(([t, x]) => [h('div', { class: 'lab' }, t), ...x.map(row)]); };
  const more = async (e) => { const b = e.target, ask = box.value.trim(), AI = await import('./ai.js'); if (AI.hasConsent() !== true) { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'This sends your notes to Google Gemini. Tap again to allow'; return; } AI.setConsent(true); }
    b.disabled = true; b.textContent = 'Reading your notes…'; let text = '', n = 0; const l = notes.slice().sort((x, y) => (y.m.at || 0) - (x.m.at || 0)); for (const x of l) { const s = `${n + 1}. ${x.text.replace(/\s+/g, ' ').trim().slice(0, 130)}\n`; if (text.length + s.length > 5900) break; text += s; n++; }
    try { const r = await AI.streamExplain({ mode: 'ask', title: 'My notes', text, question: `Which of these numbered notes are about "${ask.slice(0, 80)}", also when they use other words? Answer only with their numbers, separated by commas. If none, answer 0.` }), pick = [...new Set((r.text.match(/\d+/g) || []).map(Number))].filter((k) => k > 0 && k <= n).map((k) => l[k - 1]); if (!box.isConnected || box.value.trim() !== ask) return;
      const both = [...new Set([...about(notes, ask), ...pick])]; out.replaceChildren(...list(both), h('p', { class: 'dim' }, both.length ? `Found by meaning${n < l.length ? `, among your newest ${n} notes` : ''}.` : 'No note about this yet.')); } catch (x) { b.disabled = false; b.textContent = oops(x); } };
  const draw = () => { const t = box.value.trim(), l = about(notes, t); out.replaceChildren(...(t ? [...list(l), ...(l.length ? [] : [h('p', { class: 'dim' }, 'No note has this word.')]), notes.length ? h('button', { class: 'chip', style: 'margin-top:14px', onclick: more }, 'Look by meaning too') : null].filter(Boolean) : top.length ? [h('div', { class: 'lab' }, 'In more than one of your books'), h('div', { class: 'wrap' }, ...top.map((w) => h('button', { class: 'chip', onclick: () => { box.value = w; draw(); } }, w)))] : [h('p', { class: 'dim' }, 'Highlight in two or more books and the ideas they share will be offered here. You can also type any idea.')])); };
  sheet('One idea, all books', box, out); draw();
}

/* ---------- all notes of a book as a PDF ---------- */
export function pdfLines(id, names = {}) {
  const b = S.books.get(id), l = S.marksOf(id).filter((m) => (m.t === 'hl' || m.t === 'note') && (m.q || m.n)); if (!l.length) return null;
  return [['title', b.title], ['page', `${b.author ? b.author + '. ' : ''}${l.length} ${l.length === 1 ? 'note' : 'notes'}, ${new Date().toLocaleDateString([], { dateStyle: 'long' })}`], ...l.flatMap((m) => [m.q ? ['q' + (m.c || 'y'), m.q] : null, m.n ? ['note', m.n] : null, ['page', `Page ${m.p}${m.c && names[m.c] ? ', ' + names[m.c] : ''}`]].filter(Boolean))];
}
export async function notesPdf(c, id, names) {
  const l = pdfLines(id, names); if (!l) return c.toast('No notes in this book yet'); if (!window.Native?.notesPdf) return c.toast('This works in the Android app');
  const { ask2 } = await import('./android.js'), name = ('Notes from ' + S.books.get(id).title).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').slice(0, 90).trim(); c.toast('Making the PDF…');
  try { const r = await ask2((cb) => Native.notesPdf(cb, name, JSON.stringify(l))); c.sheet('Your notes as a PDF', c.h('p', {}, `“${name}.pdf” is in the Downloads folder of this device.`), c.h('button', { class: 'btn', style: 'width:100%', onclick: () => Native.sharePdf(r.uri) }, 'Share or print')); } catch { c.toast('The PDF could not be made'); }
}

/* ---------- marks in the course lessons ---------- */
const HL = { y: '#f0c41b70', g: '#5fb87070', b: '#5a9be070', r: '#e0604f66' };
export const LCOL = Object.keys(HL);
const texts = (body) => { const w = document.createTreeWalker(body, 4), l = []; let n, at = 0; while ((n = w.nextNode())) { l.push([n, at]); at += n.data.length; } return { l, all: l.map(([x]) => x.data).join('') }; };
export function spotOf(body, r) { // where a selection sits, counted in letters from the start of the lesson
  let o = -1, z = -1; for (const [n, at] of texts(body).l) if (r.intersectsNode(n)) { const a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.data.length; if (b > a) { if (o < 0) o = at + a; z = at + b; } }
  return o < 0 ? null : { o, z, q: texts(body).all.slice(o, z) };
}
const near = (all, q, o) => { if (all.startsWith(q, o)) return o; let best = -1; for (let i = all.indexOf(q); i >= 0; i = all.indexOf(q, i + 1)) if (best < 0 || Math.abs(i - o) < Math.abs(best - o)) best = i; return best; };
export function rangeOf(body, v) {
  const { l, all } = texts(body), a = near(all, v.q, v.o), z = a + v.q.length; if (a < 0) return null; const r = document.createRange(); let on = false;
  for (const [n, at] of l) { const e = at + n.data.length; if (!on && a < e) { r.setStart(n, a - at); on = true; } if (z <= e) { r.setEnd(n, z - at); return r; } } return null;
}
export function paintLesson(body, id) {
  if (!globalThis.Highlight || !CSS.highlights) return; if (!document.getElementById('ln-hl')) { const s = document.createElement('style'); s.id = 'ln-hl'; s.textContent = LCOL.map((c) => `::highlight(ln-${c}){background-color:${HL[c]}}`).join('') + '::highlight(ln-u){text-decoration:underline 2px #d1382c}'; document.head.append(s); }
  const g = {}; if (body) for (const [, v] of live('lesson')) if (v.l === id) { const r = rangeOf(body, v); if (r) (g[v.u ? 'u' : v.c] ||= []).push(r); }
  for (const k of [...LCOL, 'u']) g[k] ? CSS.highlights.set('ln-' + k, new Highlight(...g[k])) : CSS.highlights.delete('ln-' + k);
}
export const lessonAt = (body, id, s) => live('lesson').filter(([, v]) => v.l === id).filter(([, v]) => { const a = near(texts(body).all, v.q, v.o); return a >= 0 && a < s.z && a + v.q.length > s.o; });
export function markLesson(body, id, title, s, c, u) { // the same button on the same words takes it off again
  const old = lessonAt(body, id, s).find(([, v]) => !!v.u === !!u && v.q === s.q); if (old && (u || old[1].c === c)) return dropItem('lesson', old[0]);
  return setItem('lesson', old?.[0] || S.id(), { l: id, t: title, o: s.o, q: s.q, c, ...(u ? { u: 1 } : {}) });
}
