// Real-paper page turn: perpendicular-bisector fold geometry (diagonal from corner, straight from middle),
// mirrored paper back, inner fold shadow + outer cast shadow, compositor-only Slide fallback, freed after every turn.
const REDUCE = () => document.documentElement.dataset.paper === 'ink' || matchMedia('(prefers-reduced-motion:reduce)').matches;
const EASE = (t) => 1 - Math.pow(1 - t, 3);

let active = null, fx = null;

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
  const wrap = box(half === 'right' ? W / 2 : 0, half ? W / 2 : W), b = book.getBoundingClientRect(), L = b.left - book.scrollLeft + page * W;
  const inner = document.createElement('div'); inner.className = 'flowc' + (flow.classList.contains('just') ? ' just' : ''); inner.style.cssText = flow.style.cssText;
  const kids = pageKids(flow, L, L + W); let shift = 0;
  if (kids.length) {
    const cs = getComputedStyle(flow), k = getComputedStyle(kids[0]), r = kids[0].getClientRects()[0], pitch = parseFloat(cs.getPropertyValue('--cw')) + parseFloat(cs.columnGap);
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
  if (p === 'black') return { back: '#141416', back2: '#0c0c0e', outer: 'rgba(0,0,0,0.82)', inner: 'rgba(255,255,255,0.08)', edge: 'rgba(255,255,255,0.12)' };
  if (p === 'night') return { back: '#24262a', back2: '#1b1d20', outer: 'rgba(0,0,0,0.65)', inner: 'rgba(0,0,0,0.42)', edge: 'rgba(255,255,255,0.07)' };
  if (p === 'kindle') return { back: '#d5d4ce', back2: '#c9c8c2', outer: 'rgba(0,0,0,0.32)', inner: 'rgba(0,0,0,0.2)', edge: 'rgba(255,255,255,0.45)' };
  if (p === 'sepia') return { back: '#e9d8b4', back2: '#dfd0a8', outer: 'rgba(54,38,16,0.34)', inner: 'rgba(54,38,16,0.22)', edge: 'rgba(255,250,240,0.45)' };
  if (p === 'white') return { back: '#f3f3f1', back2: '#e7e7e4', outer: 'rgba(0,0,0,0.28)', inner: 'rgba(0,0,0,0.18)', edge: 'rgba(255,255,255,0.7)' };
  return { back: '#e4e1d8', back2: '#d8d4c8', outer: 'rgba(29,28,26,0.30)', inner: 'rgba(29,28,26,0.18)', edge: 'rgba(255,255,255,0.5)' };
}

// Clip polygon of rect [0..w, 0..h] to half-plane nx*x + ny*y <= d (Sutherland-Hodgman)
function clipRectHalf(w, h, nx, ny, d) {
  const poly = [[0, 0], [w, 0], [w, h], [0, h]];
  const out = [];
  for (let i = 0; i < 4; i++) {
    const a = poly[i], b = poly[(i + 1) % 4];
    const da = nx * a[0] + ny * a[1] - d;
    const db = nx * b[0] + ny * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

// front: the sheet that moves. under: what stays still below it (the live page is below both).
// back: the page before comes back over this one, the forward turn played the other way round.
export function startTurn({ view, style, dir, two = false, front, under, back = false, onCommit, onCancel, duration = 280, grabY = 0.78 }) {
  finishNow();
  const st = effectiveStyle(style), free = () => { freeSnap(front); freeSnap(under); };
  if (st === 'none' || !front) { free(); onCommit?.(); return null; }

  const W = view.clientWidth || 1, H = view.clientHeight || 1, slide = st === 'slide', fwd = back || dir > 0;
  if (slide) two = false;
  const leafW = two ? W / 2 : W, leafX = two && fwd ? W / 2 : 0;
  const layer = document.createElement('div');
  layer.className = 'turn-layer' + (slide ? ' turn-slide' : ' turn-paper') + (two ? ' turn-two' : '');
  layer.dataset.dir = dir > 0 ? 'next' : 'prev';
  for (const e of [under, front]) if (e) { if (!e.isConnected) view.append(e); e.classList.add('on'); }
  front.classList.add('front');
  if (slide) front.style.willChange = 'transform';

  let fxCv, ctx, pal;
  if (!slide) { // one drawing surface for every turn, so none is made or thrown away while pages turn
    fxCv = fx ||= document.createElement('canvas'); const w = Math.round(W), hh = Math.round(H); if (fxCv.width !== w || fxCv.height !== hh) { fxCv.width = w; fxCv.height = hh; }
    ctx = fxCv.getContext('2d'); ctx.clearRect(0, 0, w, hh); fxCv.style.opacity = 1; pal = paperPalette(); layer.append(fxCv);
  }
  view.append(layer);

  // The corner being lifted: near the middle of the page the fold is almost straight, near a corner it is slanted
  const cornerX = fwd ? leafW : 0, cornerY = grabY >= 0.5 ? H : 0, diagFactor = Math.min(1, Math.abs(grabY - 0.5) * 2.2);
  let prog = 0, raf = 0, done = false;

  const render = (p) => {
    prog = Math.max(0, Math.min(1, p));
    const q = back ? 1 - prog : prog;
    if (slide) { front.style.transform = `translate3d(${(-q * W).toFixed(1)}px,0,0)`; return; }
    ctx.clearRect(0, 0, W, H);
    if (two) fxCv.style.opacity = prog > 0.72 ? Math.max(0, (1 - prog) / 0.28) : 1; // the back of the sheet becomes the new page
    if (q <= 0.002) { front.style.clipPath = 'none'; return; }
    if (q >= 0.998) { front.style.clipPath = 'polygon(0 0, 0 0, 0 0)'; return; }

    // Finger position in leaf-local coordinates
    const travel = q * leafW * 2;
    const fx = fwd ? leafW - travel : travel;
    const arcY = Math.sin(q * Math.PI) * H * 0.16 * diagFactor;
    const fy = cornerY === H ? H - arcY : arcY;

    // Perpendicular bisector between corner (cornerX, cornerY) and finger (fx, fy)
    let vx = cornerX - fx, vy = cornerY - fy;
    const len = Math.hypot(vx, vy) || 1;
    const nx = vx / len, ny = vy / len; // points toward the lifted corner (the turned-away side)
    const mx = (cornerX + fx) * 0.5, my = (cornerY + fy) * 0.5;
    const d = nx * mx + ny * my;

    // Remaining (unturned) front of the leaf: nx*x + ny*y <= d
    const frontPoly = clipRectHalf(leafW, H, nx, ny, d);
    if (frontPoly.length >= 3) {
      front.style.clipPath = 'polygon(' + frontPoly.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',') + ')';
    } else {
      front.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
    }

    // Turned part of the leaf: nx*x + ny*y >= d, reflected across the fold line!
    const turnedPoly = clipRectHalf(leafW, H, -nx, -ny, -d);
    if (turnedPoly.length >= 3) {
      const reflected = turnedPoly.map(([x, y]) => {
        const dist = nx * x + ny * y - d;
        return [leafX + x - 2 * dist * nx, y - 2 * dist * ny];
      });

      if (two && under) { // the old page beside it goes only where the sheet lies on it
        const u = fwd ? 0 : leafW;
        under.style.clipPath = `path(evenodd,"M0 0H${leafW}V${H}H0Z M${reflected.map(([x, y]) => `${(x - u).toFixed(1)} ${y.toFixed(1)}`).join('L')}Z")`;
      }

      const bend = Math.sin(q * Math.PI);
      const shadowW = Math.max(18, Math.min(72, leafW * 0.22 * (0.4 + 0.6 * bend)));

      // 1. Outer cast shadow on the next page underneath (on the +n side of the fold line)
      ctx.save();
      ctx.beginPath();
      ctx.rect(leafX, 0, leafW, H);
      ctx.clip();
      const gOut = ctx.createLinearGradient(
        leafX + mx, my,
        leafX + mx + nx * shadowW, my + ny * shadowW
      );
      gOut.addColorStop(0, pal.outer);
      gOut.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gOut;
      ctx.beginPath();
      // Draw band along fold line
      const tx = -ny, ty = nx, span = W + H;
      ctx.moveTo(leafX + mx - tx * span, my - ty * span);
      ctx.lineTo(leafX + mx + tx * span, my + ty * span);
      ctx.lineTo(leafX + mx + tx * span + nx * shadowW, my + ty * span + ny * shadowW);
      ctx.lineTo(leafX + mx - tx * span + nx * shadowW, my - ty * span + ny * shadowW);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Mirrored back of the sheet (polygon) with realistic paper shading
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(reflected[0][0], reflected[0][1]);
      for (let i = 1; i < reflected.length; i++) ctx.lineTo(reflected[i][0], reflected[i][1]);
      ctx.closePath();
      const backDepth = Math.max(24, len * 0.5);
      const gBack = ctx.createLinearGradient(
        leafX + mx, my,
        leafX + mx - nx * backDepth, my - ny * backDepth
      );
      gBack.addColorStop(0, pal.back2);
      gBack.addColorStop(0.18, pal.back);
      gBack.addColorStop(0.85, pal.back);
      gBack.addColorStop(1, pal.back2);
      ctx.fillStyle = gBack;
      ctx.fill();

      // 3. Inner fold shadow + subtle paper edge highlight along the curl
      const innerW = Math.min(34, backDepth * 0.45);
      const gIn = ctx.createLinearGradient(
        leafX + mx, my,
        leafX + mx - nx * innerW, my - ny * innerW
      );
      gIn.addColorStop(0, pal.inner);
      gIn.addColorStop(0.4, pal.edge);
      gIn.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gIn;
      ctx.fill();
      ctx.restore();

      // 4. Spine shadow in two-page mode
      if (two) {
        const sp = ctx.createLinearGradient(W / 2 - 14, 0, W / 2 + 14, 0);
        sp.addColorStop(0, 'rgba(0,0,0,0)');
        sp.addColorStop(0.5, pal.inner);
        sp.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sp;
        ctx.fillRect(W / 2 - 14, 0, 28, H);
      }
    }
  };

  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; done = true; if (active === ctrl) active = null; };
  const cleanup = () => { free(); layer.remove(); };
  const finish = () => { if (done) return; stop(); onCommit?.(); cleanup(); };
  const cancel = async () => { if (done) return; stop(); try { await onCancel?.(); } finally { cleanup(); } }; // the page is put back before the sheet goes
  const animateTo = (target, ms, cb) => {
    if (raf) cancelAnimationFrame(raf);
    const from = prog, dur = Math.max(40, ms); let t0 = 0;
    const step = (now) => {
      if (done) return;
      t0 ||= now; // the clock starts with the first picture, so a slow start never skips the turn
      const t = Math.min(1, (now - t0) / dur);
      render(from + (target - from) * EASE(t));
      if (t < 1) raf = requestAnimationFrame(step); else { raf = 0; cb(); }
    };
    raf = requestAnimationFrame(step);
  };
  const ctrl = {
    set(p) { if (!done) render(p); },
    commit(ms = duration) { this.leaving = false; if (!done) animateTo(1, ms, finish); },
    abort(ms = 180) { this.leaving = true; if (!done) animateTo(0, ms, cancel); },
    finish, cancel,
    get progress() { return prog; },
  };
  active = ctrl;
  render(0);
  return ctrl;
}

export { snapBook, snapOrig, freeSnap };
