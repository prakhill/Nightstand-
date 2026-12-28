// Your own shelves (a book can stand on several), each with an optional goal, and how far every shelf is read.
// Kept as list 'col' in more.js: { name, books: [ids], goal, at }, so it travels to the other devices with the word list and the rest.
import { S } from './store.js';
import * as More from './more.js';
import { categoryOf, kindOf } from './kinds.js';

if (!More.LISTS.includes('col')) More.LISTS.push('col'); // cloud.js carries only the lists named there

const NAME_MAX = 40, tidy = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
const goalOf = (g) => { const n = Math.floor(Number(g)); return n > 0 ? Math.min(n, 999) : 0; };
const get = (id) => { const v = Object.hasOwn(More.items('col'), id) ? More.items('col')[id] : null; return v && !v.x ? v : null; };
const list = (v) => Array.isArray(v?.books) ? v.books : [];
const put = async (id, v, syncSoon) => { await More.setItem('col', id, { name: v.name, books: [...new Set(list(v))], goal: goalOf(v.goal) }); syncSoon?.(); };

/* ---------- the shelves themselves ---------- */
export const allCollections = () => More.live('col').map(([id, v]) => ({ id, name: v.name || 'Shelf', books: list(v), goal: goalOf(v.goal), at: v.at || 0 })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
export const collectionsOf = (bookId) => allCollections().filter((c) => c.books.includes(bookId));
export const booksInCollection = (colId, booksMap = S.books) => list(get(colId)).filter((id) => booksMap.has(id)).map((id) => [id, booksMap.get(id)]);

export async function createCollection(name, goal, syncSoon) { // returns its id; the same name twice is the same shelf
  const n = tidy(name); if (!n) return null; const same = allCollections().find((c) => c.name.toLowerCase() === n.toLowerCase()); if (same) return same.id;
  const slug = n.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''), id = slug && !get('c-' + slug) ? 'c-' + slug : 'c-' + S.id();
  await put(id, { name: n, books: [], goal }, syncSoon); return id;
}
export async function toggleBookInCollection(colId, bookId, syncSoon) { // returns whether the book stands there now
  const c = get(colId); if (!c || !bookId) return false; const l = list(c), on = !l.includes(bookId);
  await put(colId, { ...c, books: on ? [...l, bookId] : l.filter((x) => x !== bookId) }, syncSoon); return on;
}
export async function setCollectionGoal(colId, goal, syncSoon) { const c = get(colId); if (c && goalOf(goal) !== goalOf(c.goal)) await put(colId, { ...c, goal }, syncSoon); }
export async function deleteCollection(colId, syncSoon) { if (!get(colId)) return; await More.dropItem('col', colId); syncSoon?.(); }
export async function moveBook(from, to) { // a book gets a new id when it moves into Drive
  for (const c of collectionsOf(from)) await put(c.id, { ...c, books: c.books.map((x) => x === from ? to : x) });
}

/* ---------- how far a shelf is read ---------- */
export function progressOf(entries) { let total = 0, done = 0; for (const [, b] of entries) { total++; if (b.done) done++; } return { total, done, pct: total ? Math.round(done / total * 100) : 0 }; }
// The same names as the headings in the library. kind: the kind the library is narrowed to ('' for all)
export function shelfProgress(shelfName, booksMap = S.books, kind = '') {
  const want = shelfName === 'General reading' ? '' : shelfName || '', at = (b) => { const k = kindOf(b); return kind ? categoryOf(b) : k === 'paper' ? 'Research papers' : k === 'document' ? 'Documents' : categoryOf(b); };
  return progressOf([...booksMap].filter(([, b]) => (!kind || kindOf(b) === kind) && at(b) === want));
}
export function collectionProgress(colId, booksMap = S.books) { // with a goal: books finished against the goal
  const p = progressOf(booksInCollection(colId, booksMap)), goal = goalOf(get(colId)?.goal), of = goal || p.total; return { ...p, goal, of, pct: of ? Math.min(100, Math.round(p.done / of * 100)) : 0 };
}
export function colBar({ total, done }) { // the small pill beside a shelf's name; nothing until a book there is finished
  if (!total || !done) return null; const e = document.createElement('span'); e.className = 'col-bar'; e.textContent = `${done} of ${total} read`; return e;
}

/* ---------- the sheet ---------- */
export function collectionSheet(ctx, forBookId = null) {
  const { h, sheet, closeSheet, toast, syncSoon } = ctx; injectCss(); const book = forBookId ? S.books.get(forBookId) : null; if (forBookId && !book) return toast('That book is no longer in the library');
  const changed = () => ctx.onChange?.(), out = h('div');
  const name = h('input', { type: 'text', placeholder: book ? 'New shelf, like Must Read 2027' : 'Name, like Trading Desk', 'aria-label': 'Name of the new shelf', maxLength: NAME_MAX }), goal = h('input', { type: 'number', min: 1, max: 999, inputMode: 'numeric', placeholder: 'Goal', 'aria-label': 'Goal: how many books to finish, optional', class: 'col-goal' });
  const make = h('form', { class: 'col-new', onsubmit: async (e) => {
    e.preventDefault(); const n = tidy(name.value); if (!n) return toast('Give the shelf a name'); const old = allCollections().find((c) => c.name.toLowerCase() === n.toLowerCase());
    const id = await createCollection(n, goal.value, syncSoon); if (book && !get(id).books.includes(forBookId)) await toggleBookInCollection(id, forBookId, syncSoon); else if (old && !book) toast('You already have a shelf with this name');
    name.value = goal.value = ''; changed(); draw();
  } }, name, goal, h('button', { class: 'btn', type: 'submit' }, book ? 'Add' : 'Create'));

  const pick = (c) => { const on = c.books.includes(forBookId); return h('button', { class: 'it col-pick', role: 'checkbox', 'aria-checked': String(on), onclick: async () => { await toggleBookInCollection(c.id, forBookId, syncSoon); changed(); draw(c.id); }, 'data-col': c.id }, h('span', { class: 'col-box', 'aria-hidden': 'true' }, on ? '✓' : ''), h('span', { class: 'grow' }, c.name), h('small', {}, `${booksInCollection(c.id).length}`)); };
  const card = (c) => {
    const p = collectionProgress(c.id), bar = h('i', { style: `width:${p.pct}%` }), n = p.total === 1 ? '1 book' : `${p.total} books`;
    const g = h('input', { type: 'number', min: 1, max: 999, inputMode: 'numeric', value: c.goal || '', placeholder: 'None', 'aria-label': `Goal for ${c.name}`, class: 'col-goal', onchange: async () => { await setCollectionGoal(c.id, g.value, syncSoon); changed(); draw(); } });
    const del = h('button', { class: 'chip', onclick: async () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Tap again. The books stay'; return; } await deleteCollection(c.id, syncSoon); changed(); draw(); } }, 'Delete');
    return h('div', { class: 'it' }, h('button', { class: 'col-open', onclick: () => { if (!p.total) return toast('This shelf is empty. Add books from their options'); closeSheet(); ctx.onPick?.(c.id); } }, h('b', {}, c.name), h('div', { class: 'bar' }, bar), h('small', {}, p.of ? `${p.done} of ${p.of} finished${p.goal ? `, ${n} on this shelf` : ''}` : 'No books yet')), h('div', { class: 'col-row' }, h('label', { class: 'dim col-lab' }, 'Goal', g), h('span', { class: 'grow' }), del));
  };
  const draw = (focus) => {
    const l = allCollections();
    out.replaceChildren(...(l.length ? l.map(book ? pick : card) : [h('p', { class: 'dim' }, book ? 'You have no shelves of your own yet. Name the first one below.' : 'Make shelves of your own, like “Weekend Fiction”. A book can stand on more than one.')]));
    if (focus) [...out.children].find((x) => x.dataset.col === focus)?.focus({ preventScroll: true });
  };
  sheet(book ? 'Put on your shelves' : 'Your shelves', book ? h('p', { class: 'dim', style: 'margin:6px 0' }, book.title) : null, out, h('div', { class: 'lab' }, 'New shelf'), make, h('p', { class: 'dim', style: 'font-size:13px' }, 'The goal is how many books of this shelf you want to finish. You can leave it empty.')); draw();
}

/* ---------- looks: the gold ribbon on a finished spine sits above the title, which starts 22px down ---------- */
function injectCss() {
  if (typeof document === 'undefined' || document.getElementById('ns-col-css')) return; const s = document.createElement('style'); s.id = 'ns-col-css';
  s.textContent = `#grid.shelf .bk.done-book .cv::after{content:"";position:absolute;top:0;right:8px;width:9px;height:19px;z-index:3;pointer-events:none;background:linear-gradient(100deg,#a9791f 0,#f3d98b 38%,#d4a53a 62%,#94681a 100%);clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%)}
[data-paper=night] #grid.shelf .bk.done-book .cv::after,[data-paper=black] #grid.shelf .bk.done-book .cv::after{background:linear-gradient(100deg,#80601f 0,#cfb266 38%,#a9832f 62%,#6d5015 100%)}
[data-paper=ink] #grid.shelf .bk.done-book .cv::after{background:#000}
.col-bar{display:inline-block;margin-left:8px;padding:2px 9px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--dim);font:400 12px/1.4 "Atkinson Hyperlegible",system-ui,sans-serif;letter-spacing:0;vertical-align:middle;white-space:nowrap}
#sheet .col-pick{display:flex;align-items:center;gap:12px;min-height:48px}.col-box{flex:none;width:24px;height:24px;border:1.5px solid var(--dim);border-radius:7px;display:grid;place-items:center;font-weight:700;line-height:1}.col-pick[aria-checked=true] .col-box{background:var(--acc);border-color:var(--acc);color:var(--on)}
.col-open{display:block;width:100%;min-height:44px;text-align:left}.col-open b{font:650 17px/1.25 Literata,serif}.col-row{display:flex;align-items:center;gap:10px;margin-top:8px}.col-row .chip{border:1px solid var(--line)}.col-lab{display:flex;align-items:center;gap:8px;font-size:14px}.col-new{display:flex;flex-wrap:wrap;gap:8px}.col-new input[type=text]{flex:1 1 180px;width:auto!important}.col-goal{width:86px!important;flex:none}`;
  document.head.append(s);
}
injectCss();
