// Real-paper page turn. The sheet folds over a line that runs across it (slanted from a corner, straight from the middle).
// Everything is done with moves alone: a window whose edge is the fold shows what is left of the page, and in it lies the
// back of the sheet, turned over that same line. Nothing is painted again while it moves, and once the finger is off, the
// graphics chip plays the rest by itself, so work going on in the app cannot make it stutter.
const REDUCE = () => document.documentElement.dataset.paper === 'ink' || matchMedia('(prefers-reduced-motion:reduce)').matches;
// Sets off gently from rest, or goes on at the speed the finger had, and comes to rest softly. v: speed at the start, in whole ways per duration
const spring = (v = 0, k = 5.2) => { const c = Math.max(0, Math.min(k, v)), f = (t) => 1 - (1 + (k - c) * t) * Math.exp(-k * t), end = f(1); return (t) => f(t) / end; };

let active = null;

export function effectiveStyle(pref) {
  if (REDUCE()) return 'none';
  return pref === 'slide' || pref === 'none' ? pref : 'paper';
}

export function isTurning() { return !!active; }

export function finishNow() {
  if (!active) return;
  const a = active;
  active = null;
  a.leaving ? a.cancel() : a.finish(); // one that was being put back stays back
}

const box = (left, width) => {
  const w = document.createElement('div');
  w.className = 'turn-snap'; w.setAttribute('aria-hidden', 'true'); w.inert = true;
  w.style.left = left + 'px'; w.style.width = width + 'px';
  return w;
};
const pageKids = (flow, L, R) => { // the blocks on one screen; they stand in reading order, so a search by halves finds the first
  const kids = flow.children, out = []; let a = 0, b = kids.length;
  while (a < b) { const m = (a + b) >> 1, rs = kids[m].getClientRects(); (rs.length ? rs[rs.length - 1].right : -1e9) > L + 1 ? b = m : a = m + 1; }
  for (; a < kids.length; a++) { const r = kids[a].getClientRects()[0]; if (!r) continue; if (r.left >= R - 1) break; out.push(kids[a]); }
  return out;
};

// A still copy of one screen of the book, laid out exactly as the original. half: 'left' | 'right' | null
function snapBook(book, flow, page, W, half) {
  const b = book.getBoundingClientRect(), cols = W > 900 && W > b.height ? 2 : 1;
  const wrap = box(half === 'right' ? W / 2 : 0, half ? W / 2 : W), L = b.left - book.scrollLeft + page * W;
  const inner = document.createElement('div'); inner.className = 'flowc' + (flow.classList.contains('just') ? ' just' : ''); inner.style.cssText = flow.style.cssText;
  const kids = pageKids(flow, L, L + W); let shift = 0;
  if (kids.length) {
    const cs = getComputedStyle(flow), k = getComputedStyle(kids[0]), r = kids[0].getClientRects()[0], pitch = W / cols;
    shift = Math.round((r.left - parseFloat(k.marginLeft) - L - parseFloat(cs.paddingLeft)) / pitch) * pitch; // it may begin some pages back
    const gap = document.createElement('div'); gap.style.height = Math.max(0, r.top - flow.getBoundingClientRect().top - parseFloat(cs.paddingTop)) + 'px';
    inner.append(gap, ...kids.map((e) => e.cloneNode(true)));
    const f = inner.children[1]; f.style.marginTop = 0; f.style.textIndent = k.textIndent;
  }
  inner.style.position = 'absolute'; inner.style.top = 0; inner.style.left = shift - (half === 'right' ? W / 2 : 0) + 'px'; inner.style.width = W + 'px';
  wrap.append(inner);
  return wrap;
}

function snapOrig(orig, stage, cv) {
  const wrap = box(0, orig.clientWidth);
  if (cv && cv.width && cv.height) {
    // one flat, finished picture: no colour effects are left for the graphics chip to work out in every frame
    const c = document.createElement('canvas'), r = stage.getBoundingClientRect(), o = orig.getBoundingClientRect(), look = getComputedStyle(cv), k = Math.min(1, r.width * 2 / cv.width);
    c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k);
    const g = c.getContext('2d', { alpha: false }); g.fillStyle = getComputedStyle(wrap.ownerDocument.body).getPropertyValue('--bg').trim() || '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (look.filter !== 'none') g.filter = look.filter;
    if (look.mixBlendMode !== 'normal') g.globalCompositeOperation = look.mixBlendMode;
    g.drawImage(cv, 0, 0, c.width, c.height);
    c.style.cssText = `position:absolute;left:${r.left - o.left}px;top:${r.top - o.top}px;width:${r.width}px;height:${r.height}px;`;
    wrap.append(c);
    const ink = stage.querySelector('svg')?.cloneNode(true); // what was written on it turns with it
    if (ink) { ink.removeAttribute('id'); ink.style.cssText = c.style.cssText; wrap.append(ink); }
    wrap._cv = c;
  }
  return wrap;
}

function freeSnap(el) {
  if (!el) return;
  el.remove();
  const c = el._cv; if (c) { el._cv = null; setTimeout(() => { c.width = c.height = 0; }, 400); } // only once the screen no longer shows it
}

// Paper palette for back-of-sheet & shadows across all 5 paper themes
function paperPalette() {
  const p = document.documentElement.dataset.paper || 'paper';
  if (p === 'black') return { soft: 'rgba(0,0,0,.6)', back: '#141416', back2: '#0c0c0e', outer: 'rgba(0,0,0,0.82)', inner: 'rgba(255,255,255,0.08)', edge: 'rgba(255,255,255,0.12)' };
  if (p === 'night') return { soft: 'rgba(0,0,0,.42)', back: '#24262a', back2: '#1b1d20', outer: 'rgba(0,0,0,0.65)', inner: 'rgba(0,0,0,0.42)', edge: 'rgba(255,255,255,0.07)' };
  if (p === 'kindle') return { soft: 'rgba(0,0,0,.16)', back: '#d5d4ce', back2: '#c9c8c2', outer: 'rgba(0,0,0,0.32)', inner: 'rgba(0,0,0,0.2)', edge: 'rgba(255,255,255,0.45)' };
  if (p === 'sepia') return { soft: 'rgba(54,38,16,.18)', back: '#e9d8b4', back2: '#dfd0a8', outer: 'rgba(54,38,16,0.34)', inner: 'rgba(54,38,16,0.22)', edge: 'rgba(255,250,240,0.45)' };
  if (p === 'white') return { soft: 'rgba(0,0,0,.14)', back: '#f3f3f1', back2: '#e7e7e4', outer: 'rgba(0,0,0,0.28)', inner: 'rgba(0,0,0,0.18)', edge: 'rgba(255,255,255,0.7)' };
  return { soft: 'rgba(29,28,26,.16)', back: '#e4e1d8', back2: '#d8d4c8', outer: 'rgba(29,28,26,0.30)', inner: 'rgba(29,28,26,0.18)', edge: 'rgba(255,255,255,0.5)' };
}

// front: the sheet that moves. under: what stays still below it (the live page is below both).
// rear: what is printed on the other side of the sheet, when two pages lie open.
// back: the page before comes back over this one, the forward turn played the other way round.
export function startTurn({ view, style, dir, two = false, front, under, rear, back = false, onCommit, onCancel, duration = 460, grabY = 0.78 }) {
  finishNow();
  const st = effectiveStyle(style), free = () => { freeSnap(front); freeSnap(under); freeSnap(rear); };
  if (st === 'none' || !front) { free(); onCommit?.(); return null; }

  const vr = view.getBoundingClientRect(), W = vr.width || 1, H = vr.height || 1, slide = st === 'slide', fwd = back || dir > 0;
  if (slide) two = false;
  const leafW = two ? W / 2 : W, leafX = two && fwd ? W / 2 : 0, S = Math.ceil(H + leafW * .6);
  const el = (cls, css, ...kids) => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; e.append(...kids.filter(Boolean)); return e; };
  const layer = el('turn-layer' + (slide ? ' turn-slide' : ' turn-paper') + (two ? ' turn-two' : ''), '');
  layer.dataset.dir = dir > 0 ? 'next' : 'prev';
  if (under) { if (!under.isConnected) view.append(under); under.classList.add('on'); }
  front.classList.add('on', 'front');

  let parts; // what moves, each with its place at any moment of the turn
  const cornerX = fwd ? leafW : 0, low = grabY >= 0.5, cornerY = low ? H : 0, slant = Math.min(1, Math.abs(grabY - 0.5) * 2.2);
  const fold = (p) => { // the line half way between the corner and where that corner has been carried to
    const q = Math.max(.0004, Math.min(1, back ? 1 - p : p)), way = q * leafW * 2, lift = Math.sin(q * Math.PI) * H * .16 * slant;
    const vx = fwd ? way : -way, vy = low ? lift : -lift; // from there back to the corner
    return { q, x: leafX + cornerX - vx / 2, y: cornerY - vy / 2, a: Math.atan2(vy, vx), bend: Math.sin(q * Math.PI) };
  };
  if (slide) {
    const shade = el('turn-edge', 'left:100%;top:0;bottom:0;width:28px;background:linear-gradient(90deg,rgba(0,0,0,.22),transparent)');
    const page = el('turn-move', 'inset:0', front, shade); layer.append(page);
    parts = [[page, (p) => ({ transform: `translate3d(${(-(back ? 1 - p : p) * (W + 28)).toFixed(2)}px,0,0)` })]];
  } else {
    const pal = paperPalette(), n = (v) => v.toFixed(3), line = (f) => `translate(${n(f.x)}px,${n(f.y)}px) rotate(${f.a.toFixed(5)}rad)`, undo = (f) => `rotate(${(-f.a).toFixed(5)}rad) translate(${n(-f.x)}px,${n(-f.y)}px)`;
    const wide = Math.round(Math.min(90, leafW * .2)), curl = Math.round(Math.min(220, leafW * .42));
    if (rear) { rear.classList.add('on'); rear.style.left = 0; rear.style.width = leafW + 'px'; rear.style.transform = 'scaleX(-1)'; }
    const crease = el('turn-move', `left:${-leafX}px;top:${-S}px;width:${curl}px;height:${2 * S}px;transform-origin:0 ${S}px;background:linear-gradient(90deg,${pal.inner},${pal.edge} 11%,transparent 46%)`);
    const sheet = el('turn-move turn-back', `left:${leafX}px;top:0;width:${leafW}px;height:${H}px;transform-origin:${-leafX}px 0;background:${rear ? 'var(--bg)' : pal.back};box-shadow:0 0 26px ${pal.soft}`, rear, crease);
    const hold = el('turn-move', `left:${S}px;top:${S}px;width:${W}px;height:${H}px;transform-origin:0 0`, front, sheet);
    const win = el('turn-move turn-win', `left:${-S}px;top:${-S}px;width:${S}px;height:${2 * S}px;transform-origin:${S}px ${S}px`, hold);
    const cast = el('turn-move', `left:0;top:${-S}px;width:${wide}px;height:${2 * S}px;transform-origin:0 ${S}px;background:linear-gradient(90deg,${pal.outer},transparent)`);
    layer.append(two ? el('turn-half', `left:${leafX}px;width:${leafW}px`, el('turn-move', `left:${-leafX}px;top:0;width:${W}px;height:${H}px`, cast)) : cast, win);
    parts = [
      [win, (p, f) => ({ transform: line(f) })],
      [hold, (p, f) => ({ transform: undo(f) })],
      [sheet, (p, f) => ({ transform: `${line(f)} scaleX(-1) ${undo(f)}` })],
      [crease, (p, f) => ({ transform: line(f) })],
      [cast, (p, f) => ({ transform: `${line(f)} scaleX(${(.35 + .65 * f.bend).toFixed(3)})`, opacity: Math.min(1, f.bend * 1.7).toFixed(3) })],
    ];
  }
  view.append(layer);

  let prog = 0, done = false, run = null, timer = 0;
  const render = (p) => { prog = Math.max(0, Math.min(1, p)); const f = fold(prog); for (const [e, at] of parts) Object.assign(e.style, at(prog, f)); };
  const still = () => { clearTimeout(timer); if (run) { for (const a of run) { a.onfinish = null; a.cancel(); } run = null; } };
  const stop = () => { still(); done = true; if (active === ctrl) active = null; };
  const cleanup = () => { free(); layer.remove(); };
  const finish = () => { if (done) return; render(1); stop(); onCommit?.(); cleanup(); };
  const cancel = async () => { if (done) return; render(0); stop(); try { await onCancel?.(); } finally { cleanup(); } }; // the page is put back before the sheet goes
  const animateTo = (target, ms, v, cb) => {
    if (done) return; still(); const from = prog, dur = Math.max(60, ms), n = Math.max(6, Math.round(dur / 11)), ease = spring(v), frames = parts.map(() => []);
    for (let i = 0; i <= n; i++) { const p = from + (target - from) * ease(i / n), f = fold(p); parts.forEach(([, at], k) => frames[k].push(at(p, f))); }
    run = parts.map(([e], k) => e.animate(frames[k], { duration: dur, fill: 'forwards' }));
    let over = false; const end = () => { if (over || done) return; over = true; cb(); };
    run[0].onfinish = end; timer = setTimeout(end, dur + 260); // a screen that is off plays nothing
  };
  const ctrl = {
    set(p) { if (!done && !run) render(p); },
    commit(ms = duration, v = 0) { this.leaving = false; animateTo(1, ms, v, finish); },
    abort(ms = 260, v = 0) { this.leaving = true; animateTo(0, ms, v, cancel); },
    finish, cancel,
    get progress() { return prog; },
  };
  active = ctrl;
  render(0);
  return ctrl;
}

export { snapBook, snapOrig, freeSnap };
