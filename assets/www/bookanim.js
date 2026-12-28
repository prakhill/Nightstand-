// The book opens and shuts like a real hardcover. It is lifted off the shelf, the cover swings round its spine, and a book
// already begun lets its leaves run by: few and calm near the start, many and quick near the end.
// Only moves and see-through are animated, so the graphics chip plays it all by itself. One layer (.book-morph), always taken away again.
const CSS = `
.book-morph.nsb{position:fixed;inset:0;z-index:50;pointer-events:none;overflow:hidden;perspective:none;transform:none;will-change:opacity;contain:layout style paint}
.nsb div{box-sizing:border-box}
.nsb-book{position:absolute;transform-origin:0 0;will-change:transform}
.nsb-stack,.nsb-page,.nsb-leaf,.nsb-cover,.nsb-face{position:absolute;inset:0;border-radius:2px 3px 3px 2px}
.nsb-stack{inset:1px -2px -2px 1px;background:var(--nsb-edge);box-shadow:inset -.5px -.5px 0 var(--nsb-edge2),inset -1.5px -1.5px 0 var(--nsb-edge),inset -2px -2px 0 var(--nsb-edge2),0 3px 10px rgba(0,0,0,.34)}
.nsb-page{background:var(--nsb-paper)}
.nsb-spine{position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.34),rgba(0,0,0,.12) 5%,transparent 17%)}
.nsb-leaf{transform-origin:0 50%;will-change:transform;background:linear-gradient(90deg,rgba(0,0,0,.2),transparent 14%,transparent 66%,rgba(0,0,0,.1)),var(--nsb-paper);border-right:1px solid var(--nsb-edge2)}
.nsb-cover{transform-origin:0 50%;transform-style:preserve-3d;will-change:transform}
.nsb-face{backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}
.nsb-in{transform:rotateY(180deg);background:linear-gradient(270deg,rgba(0,0,0,.26),transparent 12%),var(--nsb-edge);border:1px solid var(--nsb-edge2)}
.nsb-hinge{position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.2),rgba(255,255,255,.14) 3%,rgba(0,0,0,.16) 6%,transparent 10%)}`;

let active = null;

function css() {
  if (document.getElementById('ns-bookanim-css')) return;
  const s = document.createElement('style'); s.id = 'ns-bookanim-css'; s.textContent = CSS; document.head.append(s);
}
const el = (cls, ...kids) => { const e = document.createElement('div'); e.className = cls; e.append(...kids); return e; };

function still(f) {
  try { if (typeof f === 'function' ? f() : f) return true; } catch { /* asked below */ }
  return document.documentElement.dataset.paper === 'ink' || matchMedia('(prefers-reduced-motion:reduce)').matches;
}
function seen(e) { // where the cover stands, or null when it cannot be seen
  if (!e?.isConnected) return null;
  const r = e.getBoundingClientRect();
  return !r.width || !r.height || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth ? null : r;
}

// The copy leaves the shelf, and with it the shelf's own rules: what they made of it is written on the copy itself
const LOOK = ['display', 'flexDirection', 'alignItems', 'justifyContent', 'padding', 'background', 'color', 'font', 'letterSpacing', 'textAlign', 'textShadow', 'textTransform', 'writingMode', 'filter', 'opacity', 'border', 'borderRadius', 'overflow', 'webkitLineClamp', 'webkitBoxOrient', 'objectFit'];
function copyOf(from) {
  const c = from.cloneNode(true), a = [from, ...from.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')];
  if (a.length < 40) a.forEach((x, i) => { if (!(x instanceof HTMLElement)) return; const s = getComputedStyle(x); for (const k of LOOK) b[i].style[k] = s[k]; });
  for (const x of b) { x.removeAttribute('id'); if (x.style) { x.style.animation = 'none'; x.style.transition = 'none'; } }
  Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', maxWidth: 'none', aspectRatio: 'auto', margin: '0', transform: 'none', boxShadow: 'none' });
  return c;
}

function build(from, r, paper, leaves) {
  css();
  const leafEls = Array.from({ length: leaves }, () => el('nsb-leaf'));
  const cover = el('nsb-cover', el('nsb-face', copyOf(from), el('nsb-hinge')), el('nsb-face nsb-in'));
  const book = el('nsb-book', el('nsb-stack'), el('nsb-page', el('nsb-spine')), ...[...leafEls].reverse(), cover); // the first leaf to turn lies on top
  book.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;perspective:${Math.round(Math.max(r.width, r.height) * 5)}px;perspective-origin:50% 45%`;
  const root = el('book-morph nsb', book); root.setAttribute('aria-hidden', 'true'); root.inert = true;
  root.style.setProperty('--nsb-paper', paper);
  root.style.setProperty('--nsb-edge', `color-mix(in srgb,${paper} 72%,#cdb88f)`);
  root.style.setProperty('--nsb-edge2', `color-mix(in srgb,${paper} 58%,#8d7b58)`);
  return { root, book, cover, leafEls, page: book.children[1] };
}
const paperOr = (bg) => bg || getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#eceae4';
const full = (r) => `translate3d(${-r.left}px,${-r.top}px,0) scale(${innerWidth / r.width},${innerHeight / r.height})`;

// How many leaves run by, how close behind each other, and how long each one takes
export function rifflePlan(pct) {
  const p = Math.min(1, +pct || 0); // kept as 0 to 1, like book.pct
  if (p <= .02) return { n: 0, gap: 0, turn: 0 };
  if (p < .2) return { n: p < .1 ? 2 : 3, gap: 110, turn: 300 };
  if (p < .6) return { n: 4 + Math.min(2, Math.floor((p - .2) / .4 * 3)), gap: 65, turn: 220 };
  return { n: 7 + Math.min(2, Math.floor((p - .6) / .4 * 3)), gap: 38, turn: 200 };
}

export function stopBookAnim() { active?.(); }

function run(o, total, anims, extra) { // plays, and ends once: by itself, by a tap, or because something else begins
  const timers = [], list = []; let over = false;
  const done = () => {
    if (over) return; over = true; if (active === done) active = null;
    timers.forEach(clearTimeout); extra?.end?.();
    for (const a of list) { a.onfinish = null; try { a.cancel(); } catch { /* gone already */ } }
    o.root.remove();
  };
  active = done;
  try {
    document.body.append(o.root);
    for (const [e, frames, opt] of anims) list.push(e.animate(frames, { fill: 'both', duration: total, ...opt }));
    if (extra?.at) timers.push(setTimeout(extra.at, extra.ms));
    list[0].onfinish = done; timers.push(setTimeout(done, total + 120)); // also ends where the browser rests its animations
  } catch (e) { done(); console.warn('book animation', e); }
}

export function openBookAnim({ fromEl, paperBg, pct = 0, stillScreen, onReveal } = {}) {
  stopBookAnim();
  const r = still(stillScreen) ? null : seen(fromEl);
  if (!r || !document.body.animate) { onReveal?.(); return; }
  const { n, gap, turn } = rifflePlan(pct), first = 225, total = n ? Math.max(620, Math.min(780, first + (n - 1) * gap + turn + 10)) : 520;
  const o = build(fromEl, r, paperOr(paperBg), n), lib = document.getElementById('lib'), rd = document.getElementById('rd');
  let shown = false;
  const show = () => { if (shown) return; shown = true; lib?.classList.remove('stay'); rd?.classList.remove('wait'); onReveal?.(); };
  const tap = () => stopBookAnim();
  lib?.classList.add('stay'); rd?.classList.add('wait'); // the shelf stays behind the book until its page covers the screen
  addEventListener('pointerdown', tap, true);
  const at = (ms) => Math.min(1, ms / total);
  run(o, total, [
    [o.root, [{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }]],
    [o.book, [{ transform: 'translate3d(0,0,0) scale(1,1)', easing: 'cubic-bezier(.3,0,.5,1)' }, { transform: 'translate3d(0,-5px,0) scale(1.04,1.04)', offset: at(90), easing: 'cubic-bezier(.45,.02,.15,1)' }, { transform: full(r), offset: .74 }, { transform: full(r) }]],
    [o.cover, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: at(40), easing: 'cubic-bezier(.35,.05,.25,1)' }, { transform: 'rotateY(-168deg)', offset: Math.min(.8, at(430)) }, { transform: 'rotateY(-168deg)' }]],
    ...o.leafEls.map((e, i) => [e, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-172deg)' }], { delay: first + i * gap, duration: turn, easing: 'cubic-bezier(.4,.05,.3,1)' }]),
  ], { at: show, ms: Math.round(total * .8), end: () => { removeEventListener('pointerdown', tap, true); show(); } });
}

// Call it when the library is on the screen again, so that the cover has its place
export function closeBookAnim({ toEl, paperBg, stillScreen } = {}) {
  stopBookAnim();
  const r = still(stillScreen) ? null : seen(toEl);
  if (!r || !document.body.animate) return;
  const o = build(toEl, r, paperOr(paperBg), 0), total = 360;
  run(o, total, [
    [o.book, [{ transform: full(r), easing: 'cubic-bezier(.4,0,.15,1)' }, { transform: 'translate3d(0,0,0) scale(1,1)' }]],
    [o.cover, [{ transform: 'rotateY(-165deg)', easing: 'cubic-bezier(.4,0,.25,1)' }, { transform: 'rotateY(0deg)', offset: .92 }, { transform: 'rotateY(0deg)' }]],
  ]);
}
