// The reading lock: the page takes no touch and no back button, the volume buttons turn it (MainActivity.java sends them here).
// Only the bulb, holding a word for its meaning, a sheet they opened and the lock itself still answer; those carry data-free.
let locked = false, turn = null, notes = {}, busy = Promise.resolve(), waiting = 0;
export const on = () => locked, can = () => typeof window.Native?.lock === 'function';
const HOW = 'Hold the lock to unlock', PATH = 'M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z', OPEN = 'M7 11V8a5 5 0 0 1 9.600-2M5.500 11h13v9h-13z';
const svg = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`, buttons = new Set();
export const CSS = `:host([data-locked]) .scroll{overflow-y:hidden;touch-action:none}:host([data-locked]) .top>:not([data-free]){opacity:.25}.lockb[hidden]{display:none}:host([data-locked]) .sel-bar>:not([data-free]){display:none!important}.lockb{touch-action:none;user-select:none;-webkit-user-select:none}.lockb.shut{color:var(--acc)}.lockb.held svg{transform:scale(1.35);transition:transform .55s}`;
export const setup = (o) => { notes = o; turn = o.turn; };
const paint = (b) => { b.innerHTML = svg(locked ? PATH : OPEN); b.classList.toggle('shut', locked); b.classList.remove('held'); b.setAttribute('aria-pressed', locked); b.title = locked ? HOW : 'Lock the page'; b.setAttribute('aria-label', b.title); };
/** One tap locks; to unlock it is held, so a hand on the glass cannot do it. */
export function button(b = document.createElement('button')) {
  let t = 0, did = false; const off = () => { clearTimeout(t); b.classList.remove('held'); };
  b.type = 'button'; b.classList.add('ic', 'lockb'); b.dataset.free = ''; b.hidden = !can();
  b.addEventListener('pointerdown', () => { did = false; off(); if (!locked) return; b.classList.add('held'); t = setTimeout(() => { did = true; set(false); }, 600); });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('click', (e) => { if (did) { did = false; return; } if (!locked) set(true); else if (!e.detail) set(false); /* a keyboard or a screen reader cannot hold */ else notes.toast?.(HOW); });
  for (const x of buttons) if (!x.isConnected) buttons.delete(x);
  buttons.add(b); paint(b); return b;
}
const FREE = '[data-free],#sheet,#back,#def', TEXT = '#book,#orig,.ln,.nw-art', TOOL = 'button,a,input,textarea,select,summary,ln-chart,svg:not(#stage svg)';
const EVENTS = ['pointerdown', 'touchstart', 'mousedown', 'click', 'dblclick', 'wheel'];
function guard(e) {
  const path = e.composedPath().filter((x) => x.nodeType === 1), has = (s) => path.some((x) => x.matches(s));
  if (has(FREE)) return;
  if (/^(pointerdown|touchstart|mousedown)$/.test(e.type) && has(TEXT) && !has(TOOL)) return; // a word may be held there; the page itself knows that it is locked
  e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault();
}
export function set(v) {
  if (v === locked || (v && !can())) return; locked = v;
  for (const e of EVENTS) v ? addEventListener(e, guard, { capture: true, passive: false }) : removeEventListener(e, guard, true);
  document.getElementById('rd').classList.toggle('locked', v); for (const id of ['learn', 'news']) document.getElementById(id)?.toggleAttribute('data-locked', v);
  buttons.forEach(paint); window.Native?.lock?.(v); notes.changed?.(v);
  notes.toast?.(v ? 'Locked. The volume buttons turn the pages. ' + HOW + '.' : 'Unlocked');
}
// a page of a lesson or a news story: a screenful, with two lines of the last one left for the eye
let goal = null, goalAt = 0;
function scroll(el, d) {
  const max = el.scrollHeight - el.clientHeight, from = Date.now() - goalAt < 600 && goal?.el === el ? goal.y : el.scrollTop, y = Math.max(0, Math.min(max, from + d * Math.max(80, el.clientHeight - 64)));
  goal = { el, y }; goalAt = Date.now(); getSelection()?.removeAllRanges(); el.scrollTo({ top: y, behavior: notes.still?.() ? 'instant' : 'smooth' });
}
window.__volume = (d) => {
  if (!locked || waiting > 3) return; waiting++; // turned one after the other, never two at once
  busy = busy.then(async () => {
    if (!locked) return; // unlocked while it waited
    const sh = document.getElementById('sheet'); if (!sh.hidden) return scroll(sh, d);
    const page = [window.__news, window.__learn].find((x) => x?.active?.())?.scroller?.(); return page ? scroll(page, d) : turn?.(d);
  }).catch(() => {}).finally(() => { waiting--; });
};
