// The Library shelf as a real one: tilt the device and the spines lean together, shake it gently and they jostle askew on the plank —
// and once you stop, a little library cat trots along the shelf nudging every book neatly upright again.
// Works only on the visible Shelf view, never with reduced motion or E-ink paper, and does nothing at all (no frames, no sensors) when idle.
const MAX = 8, STEP = 1.2, SLIDE = 2.5;              // most lean of a book, most extra lean from one book to the next (degrees), slide along the plank (px)
const DEAD = 3, FULL = 30;                           // device tilt (degrees) where books start to lean, and where they lean the most
const G = 1100, HOP_MIN = 2.5, HOP_MAX = 7.5;        // px/s², px
const SHAKE = 6.2, SHAKE_FULL = 18, SHAKE_GAP = 420; // m/s² that counts as a shake, m/s² of the highest hop, ms between two rattles
const HOLD = 680;                                    // ms a nudge() keeps its tilt before the books settle
const CAT_DELAY = 520;                               // ms after motion settles before the cat arrives to tidy
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// while the books move each spine is its own layer, so its shadows are not painted again for every frame; at rest that memory is given back
const CSS = `#grid.shelf{position:relative}#grid[data-sway] .cv[data-lean]{will-change:transform}#grid.shelf .cv[data-lean]{transform-origin:bottom center;transition:none}#grid.shelf .open:active .cv[data-lean]{translate:0 -4px}
.ns-cat{position:absolute;left:0;top:0;width:54px;height:40px;pointer-events:none;z-index:6;will-change:transform,opacity;transform-origin:center bottom;filter:drop-shadow(0 2px 3px rgba(25,15,5,.28))}
.ns-cat svg{display:block;width:100%;height:100%;overflow:visible}
.ns-cat .tail{transform-origin:13px 23px;animation:nsCatTail .9s ease-in-out infinite alternate}
.ns-cat .ear{transform-origin:37px 14px;animation:nsCatEar 2.4s ease-in-out infinite}
.ns-cat .eye{transform-origin:center;animation:nsCatBlink 3.1s ease-in-out infinite}
.ns-cat.walk .legA{transform-origin:20px 30px;animation:nsCatLegA .28s ease-in-out infinite alternate}
.ns-cat.walk .legB{transform-origin:34px 30px;animation:nsCatLegB .28s ease-in-out infinite alternate}
.ns-cat.walk .body{animation:nsCatBob .28s ease-in-out infinite alternate}
.ns-cat.nudge .paw{transform-origin:42px 28px;animation:nsCatPaw .2s ease-out}
.ns-cat .spark{opacity:0;transform-origin:46px 8px}.ns-cat.proud .spark{animation:nsCatSpark .55s ease-out forwards}
@keyframes nsCatTail{from{transform:rotate(-14deg)}to{transform:rotate(18deg)}}
@keyframes nsCatEar{0%,86%,100%{transform:rotate(0)}92%{transform:rotate(-10deg)}96%{transform:rotate(4deg)}}
@keyframes nsCatBlink{0%,90%,100%{transform:scaleY(1)}95%{transform:scaleY(.12)}}
@keyframes nsCatLegA{from{transform:rotate(-20deg)}to{transform:rotate(22deg)}}
@keyframes nsCatLegB{from{transform:rotate(22deg)}to{transform:rotate(-20deg)}}
@keyframes nsCatBob{from{transform:translateY(0)}to{transform:translateY(-1.8px)}}
@keyframes nsCatPaw{0%{transform:rotate(0) translate(0,0)}45%{transform:rotate(-38deg) translate(3px,-5px)}100%{transform:rotate(0) translate(0,0)}}
@keyframes nsCatSpark{0%{opacity:0;transform:scale(.4) translateY(4px)}35%{opacity:1;transform:scale(1.15) translateY(-3px)}100%{opacity:0;transform:scale(.8) translateY(-10px)}}`;

const CAT_SVG = `<svg viewBox="0 0 56 42" aria-hidden="true">
  <g class="body">
    <path class="tail" d="M13 24 C4 22 3 11 9 8 C12 6.5 14 9 11.5 11.5 C9 14 10 19.5 15 21.5" fill="none" stroke="#c97a3d" stroke-width="3.6" stroke-linecap="round"/>
    <g class="legA"><path d="M18 29 L16.5 38" stroke="#b3672f" stroke-width="3.4" stroke-linecap="round"/><circle cx="16.8" cy="38.2" r="1.8" fill="#f7e3cc"/></g>
    <g class="legB"><path d="M23 29 L24.5 38" stroke="#c97a3d" stroke-width="3.4" stroke-linecap="round"/><circle cx="24.6" cy="38.2" r="1.8" fill="#f7e3cc"/></g>
    <ellipse cx="26" cy="25" rx="13" ry="7.8" fill="#d98947"/>
    <path d="M20 18.2 C21.5 21 21.5 24 20 26.5 M25.5 17.5 C27 20.5 27 24 25.5 26.5 M30.5 18.5 C31.8 21 31.8 23.8 30.5 26" fill="none" stroke="#b3652b" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>
    <ellipse cx="28" cy="27.8" rx="7.5" ry="3.8" fill="#f7e3cc" opacity=".88"/>
    <g class="legB"><path d="M32 29 L30.5 38" stroke="#b3672f" stroke-width="3.4" stroke-linecap="round"/><circle cx="30.6" cy="38.2" r="1.8" fill="#f7e3cc"/></g>
    <g class="legA paw"><path d="M37 28.5 L39 38" stroke="#d98947" stroke-width="3.4" stroke-linecap="round"/><circle cx="39.2" cy="38.2" r="1.9" fill="#f7e3cc"/></g>
    <circle cx="40.5" cy="18" r="7.6" fill="#d98947"/>
    <polygon points="34.5,13 33.5,6.2 39,11" fill="#d98947"/><polygon points="35.1,12 34.6,8 38,11" fill="#f4b7a4"/>
    <g class="ear"><polygon points="41.5,11 45.8,6 46.5,13.5" fill="#d98947"/><polygon points="42.5,11.2 45.2,8 45.6,12.8" fill="#f4b7a4"/></g>
    <ellipse cx="42" cy="20.2" rx="4.2" ry="3" fill="#f7e3cc"/>
    <circle class="eye" cx="38.2" cy="17.2" r="1.25" fill="#1e1915"/>
    <circle class="eye" cx="44" cy="17.2" r="1.25" fill="#1e1915"/>
    <polygon points="40.5,19.4 42.5,19.4 41.5,20.7" fill="#d96b70"/>
    <path d="M39.6 21.5 Q41.5 22.8 43.4 21.5" fill="none" stroke="#6f3f20" stroke-width="1" stroke-linecap="round"/>
    <path d="M35.5 19.6 L31.5 19 M35.5 21 L31.8 21.6 M46.2 19.6 L50.2 19 M46.2 21 L49.8 21.6" stroke="#6f3f20" stroke-width=".75" stroke-linecap="round" opacity=".65"/>
  </g>
  <g class="spark" fill="#f0b95a">
    <path d="M47 2 L48.3 5.5 L51.8 6.8 L48.3 8.1 L47 11.6 L45.7 8.1 L42.2 6.8 L45.7 5.5 Z"/>
  </g>
</svg>`;

let ctl = null;

/** Attaches the shelf physics (once; later calls return the same controller): { setActive(on), nudge(tiltDeg, hopStrength), tidyNow(), stop() }. */
export function startShelfPhysics() { return ctl ||= build(); }

function build() {
  const $ = (s) => document.querySelector(s), root = document.documentElement, lib = $('#lib'), grid = $('#grid');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);

  let on = true, live = false, ended = false;        // wanted by the app / running now / stopped for good
  let books = [], dirty = true, raf = 0, last = 0;
  let sensed = 0, held = null, holdT = 0, target = 0; // lean from -1 (left) to 1 (right): from the sensors, from nudge(), in use
  let low = null, tiltAt = -1e9, grav = null, shookAt = -1e9;
  let tidyT = 0, catEl = null, catRaf = 0;

  const allowed = () => on && !ended && !!lib && !!grid && !lib.hidden && grid.classList.contains('shelf')
    && document.visibilityState === 'visible' && root.dataset.paper !== 'ink' && !still.matches;

  function stopCat() {
    clearTimeout(tidyT); tidyT = 0;
    cancelAnimationFrame(catRaf); catRaf = 0;
    if (catEl) { catEl.remove(); catEl = null; }
  }

  /* ---- where the books stand ---- */
  function layout() {
    dirty = false;
    const old = new Map(books.map((b) => [b.key, b])), rows = new Map(), W = grid.clientWidth;
    const g = grid.getBoundingClientRect(), gx = g.left + grid.clientLeft, gy = g.top + grid.clientTop, ly = lib.getBoundingClientRect().top - lib.scrollTop;
    books = [...grid.querySelectorAll('.bk .open .cv')].map((cv, i) => {
      const bk = cv.closest('.bk'), key = bk.dataset.bid || '#' + i, was = old.get(key), r = bk.getBoundingClientRect(); // .bk itself never moves
      const rnd = ((i * 0.618034 + 0.37) % 1);       // steady per book: no two books move quite alike
      const b = { cv, key, w: cv.offsetWidth, h: cv.offsetHeight, x: r.left - gx + r.width / 2, gy: r.bottom - gy - 16, top: r.top - ly, end: Math.round(r.bottom - ly), rnd, sign: i % 2 ? 1 : -1, vis: false, fresh: !was,
        a: was?.a || 0, v: was?.v || 0, y: was?.y || 0, vy: was?.vy || 0, mess: was?.mess || 0, mx: was?.mx || 0, t0: was?.t0 || 0, hv: was?.hv || 0, hw: was?.hw || 0, css: was && was.cv === cv ? was.css : '' };
      if (!rows.has(b.end)) rows.set(b.end, []);
      rows.get(b.end).push(b);
      return b;
    });
    // how far a book may lean before its top corner would leave the shelf
    const cap = (b, room) => b.h ? Math.asin(clamp((room - b.w / 2 - SLIDE - 1) / b.h, 0, Math.sin(MAX * RAD))) / RAD : 0;
    for (const row of rows.values()) {
      row.sort((p, q) => p.x - q.x);
      for (const b of row) { b.capL = cap(b, b.x); b.capR = cap(b, W - b.x); }
      // the book nearest the wall holds up the row; each one behind it leans on its neighbour, a little more towards the open end
      const lean = (list, c, m, k) => { let prev = Infinity; list.forEach((b, i) => {
        const u = list.length > 1 ? i / (list.length - 1) : 0;
        prev = b[m] = Math.min(5 + 3 * u - 0.5 * b.rnd * (1 - u), b[c], prev + STEP);
        b[k] = 150 - 60 * u;                         // the far end follows a moment later, like dominoes
      }); };
      lean(row, 'capL', 'maxL', 'kL'); lean([...row].reverse(), 'capR', 'maxR', 'kR');
    }
    see();
  }
  const goal = (b) => {
    const base = target > 0 ? target * b.maxR : target * b.maxL;
    return clamp(base + b.mess, -b.capL, b.capR);
  };

  /** Only books on (or just off) the screen are animated; one that scrolls in is already standing as it should. */
  function see() {
    const from = lib.scrollTop - 250, to = lib.scrollTop + lib.clientHeight + 250;
    for (const b of books) {
      const vis = b.end > from && b.top < to;
      if (b.fresh) { b.a = goal(b); b.fresh = false; }
      b.vis = vis;
      if (vis) draw(b); else { b.a = goal(b); b.v = b.y = b.vy = b.t0 = 0; }
    }
  }

  function draw(b) {
    let t = '';
    if (Math.abs(b.a) > 0.01 || b.y > 0.01 || Math.abs(b.mx) > 0.05) {
      // turning about the middle of the foot would push one corner through the plank: lift by just that much
      const up = b.y + b.w / 2 * Math.sin(Math.abs(b.a) * RAD);
      const dx = SLIDE * b.a / MAX + b.mx;
      t = `translate(${dx.toFixed(2)}px,${(-up).toFixed(2)}px) rotate(${b.a.toFixed(2)}deg)`;
    }
    if (t === b.css) return;
    b.css = t; b.cv.style.transform = t; b.cv.toggleAttribute('data-lean', !!t);
  }

  /* ---- adorable library cat that trots across the shelf and straightens jostled books ---- */
  function scheduleCat() {
    clearTimeout(tidyT);
    if (!live || catEl || Math.abs(target) > 0.28) return;
    if (!books.some((b) => b.vis && (Math.abs(b.mess) > 0.35 || Math.abs(b.mx) > 0.35))) return;
    tidyT = setTimeout(() => { tidyT = 0; runCatTidy(); }, CAT_DELAY);
  }

  function runCatTidy() {
    if (!live || catEl) return;
    if (dirty) layout();
    // Group visible messy books by shelf row (top-to-bottom)
    const byRow = new Map();
    for (const b of books) {
      if (!b.vis || (Math.abs(b.mess) <= 0.25 && Math.abs(b.mx) <= 0.25)) continue;
      if (!byRow.has(b.end)) byRow.set(b.end, []);
      byRow.get(b.end).push(b);
    }
    const rowList = [...byRow.entries()].sort((a, b) => a[0] - b[0]).map(([, list]) => list.sort((p, q) => p.x - q.x));
    if (!rowList.length) return;

    const cat = document.createElement('div');
    cat.className = 'ns-cat walk';
    cat.setAttribute('aria-hidden', 'true');
    cat.innerHTML = CAT_SVG;
    grid.append(cat);
    catEl = cat;

    let rowIdx = 0;
    const nextRow = () => {
      if (!live || catEl !== cat) return stopCat();
      const row = rowList[rowIdx++];
      if (!row) { stopCat(); return; }
      const y = row[0].gy - 37;
      const startX = -46;
      const endX = Math.min(grid.clientWidth + 24, row.at(-1).x + 48);
      const dist = Math.max(120, endX - startX);
      const speed = 260; // smooth brisk trot in px/s
      const walkMs = (dist / speed) * 1000;
      const fixed = new Set();
      let t0 = 0, proudAt = 0;

      cat.classList.remove('proud', 'nudge');
      cat.classList.add('walk');

      const tick = (now) => {
        if (!live || catEl !== cat) return stopCat();
        if (!t0) t0 = now;
        const elapsed = now - t0;
        const p = Math.min(1, elapsed / walkMs);
        // Smooth ease-in-out trot along the wooden shelf
        const eased = p < 0.08 ? (p / 0.08) * 0.08 : p;
        const x = startX + (endX - startX) * eased;

        // Straighten each crooked book right as the cat's paw reaches it!
        for (const b of row) {
          if (fixed.has(b.key)) continue;
          if (x + 40 >= b.x - b.w * 0.3) {
            fixed.add(b.key);
            const cur = books.find((k) => k.key === b.key) || b;
            cur.mess = 0; cur.mx = 0;
            cur.v += (cur.a > 0 ? -18 : 18); // crisp little upright snap impulse!
            wake();
            cat.classList.remove('nudge');
            void cat.offsetWidth;
            cat.classList.add('nudge');
          }
        }

        const fade = p < 0.08 ? p / 0.08 : p > 0.9 ? (1 - p) / 0.1 : 1;
        cat.style.opacity = clamp(fade, 0, 1).toFixed(2);
        cat.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;

        if (p < 1) {
          catRaf = requestAnimationFrame(tick);
        } else if (!proudAt) {
          // Ensure every book in the row is neatly straight, brief proud sparkle before next row or exit
          for (const b of row) if (!fixed.has(b.key)) { const cur = books.find((k) => k.key === b.key) || b; cur.mess = 0; cur.mx = 0; wake(); }
          if (rowIdx < rowList.length) {
            catRaf = requestAnimationFrame(nextRow);
          } else {
            proudAt = now;
            cat.classList.remove('walk', 'nudge');
            cat.classList.add('proud');
            cat.style.opacity = '1';
            const restX = Math.min(grid.clientWidth - 62, row.at(-1).x + 12);
            cat.style.transform = `translate3d(${restX.toFixed(1)}px,${y.toFixed(1)}px,0)`;
            setTimeout(() => {
              if (!live || catEl !== cat) return stopCat();
              cat.classList.remove('proud');
              cat.classList.add('walk');
              let outT0 = 0;
              const exitX = grid.clientWidth + 32;
              const leave = (ts) => {
                if (!live || catEl !== cat) return stopCat();
                if (!outT0) outT0 = ts;
                const q = Math.min(1, (ts - outT0) / 360);
                cat.style.opacity = (1 - q).toFixed(2);
                cat.style.transform = `translate3d(${(restX + (exitX - restX) * q).toFixed(1)}px,${y.toFixed(1)}px,0)`;
                if (q < 1) catRaf = requestAnimationFrame(leave);
                else stopCat();
              };
              catRaf = requestAnimationFrame(leave);
            }, 420);
          }
        }
      };
      catRaf = requestAnimationFrame(tick);
    };
    nextRow();
  }

  /* ---- the springs ---- */
  function step(b, dt, now) {
    const want = goal(b), k = (target > 0 ? b.kR : b.kL) * (0.9 + 0.2 * b.rnd);
    if (b.t0 && now >= b.t0) { b.t0 = 0; b.vy = b.hv; b.v += b.hw; }
    b.v += (k * (want - b.a) - 1.2 * Math.sqrt(k) * b.v) * dt; b.a += b.v * dt;
    if (b.a > b.capR) { b.a = b.capR; b.v *= -0.2; } else if (b.a < -b.capL) { b.a = -b.capL; b.v *= -0.2; }
    if (b.y > 0 || b.vy > 0) {
      b.vy -= G * dt; b.y += b.vy * dt;
      if (b.y <= 0) { b.y = 0; b.vy = b.vy < -30 ? -b.vy * 0.35 : 0; }
    }
    if (b.t0 || b.y > 0 || b.vy > 0 || Math.abs(want - b.a) > 0.05 || Math.abs(b.v) > 0.5) return true;
    b.a = want; b.v = 0; return false;
  }
  function frame(now) {
    raf = 0; if (!live) return;
    if (dirty) layout();
    const dt = Math.min(0.05, last ? Math.max(0, now - last) / 1000 : 1 / 60), n = Math.max(1, Math.ceil(dt * 120)); last = now;
    let busy = false;
    for (const b of books) {
      if (!b.vis) continue;
      let more = false; for (let i = 0; i < n; i++) more = step(b, dt / n, now);
      draw(b); busy ||= more;
    }
    if (busy) raf = requestAnimationFrame(frame);
    else { last = 0; grid.removeAttribute('data-sway'); scheduleCat(); } // all at rest: summon cat if books were left askew
  }
  const wake = () => { if (live && !raf) { last = 0; grid.setAttribute('data-sway', ''); raf = requestAnimationFrame(frame); } };
  function aim() {
    const f = held ?? sensed;
    if (f === target || (f && Math.abs(f - target) < 0.02)) return; // a hand is never quite still: that alone wakes nothing
    if (dirty && live) layout();
    if (Math.abs(f) > 0.35) {
      stopCat(); // user tilted again: cat scurries off and waits
      // Strong tilt leaves books slightly jostled so the cat comes to tidy them once level again
      for (const b of books) if (b.vis) {
        const dir = Math.sign(f);
        b.mess = clamp(dir * (2.2 + 3.4 * b.rnd), -b.capL * 0.75, b.capR * 0.75);
        b.mx = dir * (0.8 + 1.4 * b.rnd);
      }
    }
    target = f; for (const b of books) if (!b.vis) b.a = goal(b);
    wake();
  }
  function hop(strength) {
    if (dirty) layout();
    stopCat();
    const now = performance.now(), s = clamp(strength, 0, 1), px = HOP_MIN + (HOP_MAX - HOP_MIN) * s;
    for (const b of books) if (b.vis) {
      b.t0 = now + 90 * b.rnd; b.hv = Math.sqrt(2 * G * Math.max(HOP_MIN, px * (0.7 + 0.3 * b.rnd))); b.hw = b.sign * (24 + 44 * s);
      // Leave each shaken spine playfully askew until the library cat trots by to tidy them
      const skew = b.sign * (2.2 + 4.0 * b.rnd * (0.5 + 0.5 * s));
      b.mess = clamp(skew, -b.capL * 0.85, b.capR * 0.85);
      b.mx = b.sign * (1.0 + 1.8 * b.rnd) * (0.4 + 0.6 * s);
    }
    wake();
  }

  /* ---- the sensors ---- */
  const covered = () => !!(window.__learnActive?.() || window.__newsActive?.());
  /** dx, dy: which way is down, along the device's own right and top edges (1 = straight down). */
  function lean(dx, dy) {
    if (covered()) return;
    const q = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD, s = clamp(dx * Math.cos(q) - dy * Math.sin(q), -1, 1);
    low = low === null ? s : low + (s - low) * 0.2;
    const deg = Math.asin(low) / RAD; sensed = Math.sign(deg) * clamp((Math.abs(deg) - DEAD) / (FULL - DEAD), 0, 1);
    aim();
  }
  function onTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    tiltAt = performance.now(); lean(Math.cos(e.beta * RAD) * Math.sin(e.gamma * RAD), -Math.sin(e.beta * RAD));
  }
  function onMotion(e) {
    const g = e.accelerationIncludingGravity, now = performance.now(); let a = e.acceleration;
    if (g?.x != null && g.y != null && g.z != null) {
      const f = grav ? 0.1 : 1; grav ||= { x: 0, y: 0, z: 0 };
      for (const k of ['x', 'y', 'z']) grav[k] += (g[k] - grav[k]) * f;
      if (a?.x == null) a = { x: g.x - grav.x, y: g.y - grav.y, z: g.z - grav.z };
      const len = Math.hypot(g.x, g.y, g.z);
      if (now - tiltAt > 1000 && len > 4) lean(-g.x / len, -g.y / len); // no tilt sensor: gravity tells the same (Android's signs)
    }
    if (a?.x == null) return;
    const hit = Math.hypot(a.x, a.y || 0, a.z || 0);
    if (hit > SHAKE && now - shookAt > SHAKE_GAP && !covered()) { shookAt = now; hop((hit - SHAKE) / (SHAKE_FULL - SHAKE)); }
  }
  const onScroll = () => { if (!dirty && (raf || target || books.some((b) => b.css))) { see(); wake(); } };

  /* ---- on and off ---- */
  function check() {
    const now = allowed(); if (now === live) return;
    live = now;
    const f = now ? 'addEventListener' : 'removeEventListener';
    window[f]('deviceorientation', onTilt, { passive: true }); window[f]('devicemotion', onMotion, { passive: true }); lib?.[f]('scroll', onScroll, { passive: true });
    if (now) { dirty = true; return; }
    stopCat();
    cancelAnimationFrame(raf); clearTimeout(holdT); raf = last = holdT = sensed = target = 0; held = low = grav = null; tiltAt = -1e9;
    for (const b of books) { b.mess = b.mx = 0; b.cv.style.transform = ''; b.cv.removeAttribute('data-lean'); }
    grid?.removeAttribute('data-sway'); books = []; dirty = true;
  }
  const relayout = () => { dirty = true; if (live && (raf || target || books.some((b) => b.css))) { layout(); wake(); } }; // before the next paint, so a redrawn shelf keeps its lean
  const isCatMut = (m) => m.type === 'childList' && [...m.addedNodes, ...m.removedNodes].every((n) => n.classList?.contains('ns-cat'));
  const seen = new MutationObserver((l) => { check(); if (l.some((m) => m.type === 'childList' && !isCatMut(m))) relayout(); });
  if (lib) seen.observe(lib, { attributes: true, attributeFilter: ['hidden'] });
  if (grid) seen.observe(grid, { attributes: true, attributeFilter: ['class'], childList: true });
  seen.observe(root, { attributes: true, attributeFilter: ['data-paper'] });
  const sized = new ResizeObserver(relayout); if (grid) sized.observe(grid);
  document.addEventListener('visibilitychange', check); still.addEventListener?.('change', check);
  check();

  return {
    /** false = pause: books stand straight and the sensors are let go; true = carry on. */
    setActive(v) { on = !!v; check(); },
    /** Leans the books for a moment (degrees, -8 left … 8 right) and/or makes them hop (0–1 = 2–6 px). False when the shelf is not in play. */
    nudge(tiltDeg = 0, hopStrength = 0) {
      check(); if (!live) return false;
      if (+tiltDeg) { held = clamp(tiltDeg / MAX, -1, 1); clearTimeout(holdT); holdT = setTimeout(() => { held = null; aim(); }, HOLD); aim(); }
      if (hopStrength > 0) hop(hopStrength);
      return true;
    },
    /** Summons the library cat immediately to tidy any askew books on the shelf. */
    tidyNow() { check(); if (!live) return false; runCatTidy(); return true; },
    /** Lets go of everything; startShelfPhysics() can be called again afterwards. */
    stop() {
      if (ended) return;
      ended = true; check(); seen.disconnect(); sized.disconnect(); css.remove();
      document.removeEventListener('visibilitychange', check); still.removeEventListener?.('change', check); ctl = null;
    },
  };
}
