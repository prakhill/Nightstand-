// Podcast mode: a book or a saved article read aloud, with a small player at the bottom of the page.
// One sentence at a time, so a pause, a skip or a new speed always lands on a whole sentence, and the page follows the voice.
const CSS = `
#podcastBar{position:absolute;z-index:3;left:calc(8px + var(--sl));right:calc(8px + var(--sr));bottom:calc(8px + var(--sb));max-width:520px;margin:0 auto;padding:4px 6px 6px 14px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:18px;box-shadow:0 4px 18px #0004;transition:transform .22s var(--ef)}
#rd:not(.clean) #podcastBar{transform:translateY(calc(-1*var(--pod-up,0px)))}
#rd.pod-on{padding-bottom:calc(var(--sb) + var(--pod-h,112px) + 12px)}
#podcastBar .pod-row{display:flex;align-items:center;gap:2px}
#podcastBar .pod-say{flex:1;min-width:0;line-height:1.3}
#podcastBar .pod-say>*{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#podcastBar b{font-weight:600;font-size:15px}
#podcastBar small{font-size:13px;color:var(--dim);font-variant-numeric:tabular-nums}
#podcastBar .pod-keys{justify-content:space-between;margin-left:-8px}
#podcastBar button{min-width:44px;min-height:44px;padding:0 8px;border:0;border-radius:22px;background:none;color:inherit;font:inherit;font-size:14px;flex:none;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;cursor:pointer}
#podcastBar button:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}
#podcastBar .pod-play{width:48px;height:48px;padding:0;background:var(--ink);color:var(--card)}
#podcastBar svg{width:22px;height:22px;fill:currentColor;display:block}
#podcastBar .pod-nap.on{color:var(--acc);font-weight:600}
[data-paper=ink] #podcastBar{border:2px solid #000;transition:none}
@media(prefers-reduced-motion:reduce){#podcastBar{transition:none}}
.ns-speak-now{background:color-mix(in srgb,#f0b34a 34%,transparent);border-radius:2px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
:is([data-paper=ink],[data-paper=kindle]) .ns-speak-now{background:none;text-decoration:underline solid var(--ink) 2px;text-underline-offset:.22em;text-decoration-skip-ink:none}`;
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
export const SPEEDS = [.8, 1, 1.2, 1.5, 1.8];
const STEP = 2, BLANK = 12, NAPS = { 0: 'Off', 15: '15m', 30: '30m', ch: 'Chapter' }; // STEP: about 15 seconds, in sentences
const key = (p, o) => p * 1e6 + (o || 0);

function css() {
  if (document.getElementById('ns-podcast-css')) return;
  const s = document.createElement('style'); s.id = 'ns-podcast-css'; s.textContent = CSS; document.head.append(s);
}

// what is said: without note numbers, long addresses and the marks of a broken line
const spoken = (t) => t.replace(/\u00ad/g, '').replace(/(\p{L})[-‐‑]\s*\n\s*(?=\p{Ll})/gu, '$1').replace(/\bhttps?:\/\/(?:www\.)?([^\s/)]+)\S*/gi, '$1').replace(/\[\d{1,3}(?:\s*[,–-]\s*\d{1,3})*\]/g, '').replace(/\s+/g, ' ').trim();
const SHORT = /(?:^|[\s(“"])(?:Mr|Mrs|Ms|Dr|Prof|Rs|No|vs|St|Sr|Jr|Fig|Inc|Ltd|Co|e\.g|i\.e|[\p{Lu}])\.\s*$/u;

// Sentences of a text: [{ a, b }]. A very long one is cut at a space, as voices give up on them
export function cutSentences(t) {
  const whole = [];
  for (const m of t.matchAll(/[^.!?…।]+(?:[.!?…।]+(?!\s)[^.!?…।]*)*[.!?…।]*["”’')\]]*\s*|[.!?…।]+\s*/g)) {
    const a = m.index, b = a + m[0].length, last = whole.at(-1);
    last && SHORT.test(t.slice(last.a, last.b)) ? last.b = b : whole.push({ a, b }); // "Mr." does not end a sentence
  }
  const out = [];
  for (const { a, b } of whole) for (let i = a; i < b;) {
    let j = Math.min(b, i + 350); if (j < b) { const sp = t.lastIndexOf(' ', j); j = sp > i ? sp + 1 : j; }
    if (/[\p{L}\p{N}]/u.test(t.slice(i, j))) { let x = i, z = j; while (/\s/.test(t[x])) x++; while (/\s/.test(t[z - 1])) z--; out.push({ a: x, b: z }); }
    i = j;
  }
  return out;
}

function fromSpans(spans) { // the pages laid out now, block by block
  const out = []; let el = null, t = '', at = [];
  const flush = () => {
    for (const { a, b } of cutSentences(t)) {
      const i = at.findLastIndex((x) => x.at <= a), j = at.findLastIndex((x) => x.at < b), f = at[i], l = at[j], say = spoken(t.slice(a, b));
      if (say) out.push({ say, p: f.s._pos[0], o: f.s._pos[1] + a - f.at, p2: l.s._pos[0], o2: l.s._pos[1] + b - l.at, bits: at.slice(i, j + 1).map((x) => [x.s, Math.max(0, a - x.at), Math.min(x.s._t.length, b - x.at)]) });
    } t = ''; at = [];
  };
  for (const s of spans || []) { if (!s._t || s._over) continue; if (s.parentNode !== el) { flush(); el = s.parentNode; } at.push({ at: t.length, s }); t += s._t; }
  flush(); return out;
}
const fromText = (t, p) => cutSentences(t).map(({ a, b }) => ({ say: spoken(t.slice(a, b)), p, o: a, p2: p, o2: b })).filter((s) => s.say);

const pieces = (span, a, b) => { // the text between two places of one piece, however many marks lie in it
  const out = [], w = document.createTreeWalker(span, NodeFilter.SHOW_TEXT); let n, at = 0;
  while ((n = w.nextNode())) { const x = Math.max(a, at) - at, z = Math.min(b, at + n.length) - at; if (z > x) out.push([n, x, z]); at += n.length; if (at >= b) break; }
  return out;
};

export function createPodcastPlayer(ctx) {
  const { R, S, h, toast = () => {} } = ctx, voice = () => ctx.Native || window.Native, $ = (id) => document.getElementById(id);
  let active = false, want = false, run = null, list = [], idx = 0, tag = null, listP = 0, listK = -1, seen = null, book = '', chain = Promise.resolve();
  let nap = 0, until = 0, end = 0, hush = null, bar = null, ui = null, watch = null, kept = null, count = 0, ownRate = 1;
  const rate = () => +ctx.getRate?.() || ownRate, name = () => S?.books?.get(book)?.title || 'Reading aloud';
  const awake = (on) => { try { ctx.keepAwake ? ctx.keepAwake(on) : voice()?.awake?.(on); } catch { /* the screen may sleep */ } };
  const inBook = () => R.mode !== 'page', spot = () => inBook() ? `${R.k}:${R.page}` : 'p' + R.pos.p;

  /* the sentence on the page */
  let lit = [];
  function unlight() { const homes = new Set(); for (const e of lit) if (e.parentNode) { homes.add(e.parentNode); e.replaceWith(...e.childNodes); } lit = []; for (const p of homes) p.normalize(); }
  function light(s) {
    const g = getSelection(), flow = $('flow'); if (g && !g.isCollapsed && flow?.contains(g.anchorNode)) return; // words being chosen are never moved about
    unlight(); if (!s?.bits || !inBook()) return;
    for (const [span, a, b] of s.bits) for (const [n, x, z] of pieces(span, a, b)) {
      const mid = x ? n.splitText(x) : n; if (z - x < mid.length) mid.splitText(z - x);
      const e = document.createElement('span'); e.className = 'ns-speak-now'; mid.replaceWith(e); e.append(mid); lit.push(e);
    }
  }
  function onScreen(s) {
    if (!inBook()) return s.p === R.pos.p || s.p === listP && seen === spot();
    const [span, a, b] = s.bits[0], q = pieces(span, a, b)[0], v = $('book')?.getBoundingClientRect(); if (!q || !v) return true;
    const g = document.createRange(); g.setStart(q[0], q[1]); g.setEnd(q[0], q[1] + 1); const r = g.getClientRects()[0]; return !r || (r.left >= v.left - 1 && r.left < v.right - 1);
  }

  /* where we are in the text */
  const from = (pos) => { const k = key(pos.p, pos.o), i = list.findIndex((s) => key(s.p2, s.o2) > k + 1); return i < 0 ? list.length : i; };
  async function load() {
    if (inBook()) { tag = R.spans; listK = R.k; list = fromSpans(R.spans); return; }
    const p = R.pos.p; tag = 'page'; listK = -1; listP = p; let t = ''; try { t = (await R.x.raw(p)).text || ''; } catch { /* a page that cannot be read is passed over */ } listP = p; list = fromText(t, p);
  }
  const seek = async (p, o) => { await ctx.onSeekPage?.(p, o); seen = spot(); };
  async function settle() { // the reader may have turned pages, changed the letters or the view since the last sentence
    const was = list[idx], same = inBook() ? tag === R.spans : tag === 'page' && (R.pos.p === listP || seen === spot());
    if (!same) { const again = inBook() && listK === R.k; await load(); idx = from(again && was ? was : R.pos); seen = spot(); } else if (was && seen !== null && seen !== spot() && !onScreen(was)) { idx = from(R.pos); seen = spot(); }
  }
  async function cross(step) { // on to the pages after these, or back to the ones before
    const p = inBook() ? (step > 0 ? R.sec.b + 1 : R.sec.a - 1) : listP + step; if (!(p >= 1 && p <= R.N) || !ctx.onSeekPage) return false;
    const k = R.k, was = listP; await seek(p, 0); if (!active || (inBook() ? R.k === k : R.pos.p === was && step < 0)) return false;
    await load(); if (!inBook() && listP !== p) { listP = p; let t = ''; try { t = (await R.x.raw(p)).text || ''; } catch { /* passed over */ } list = fromText(t, p); } // two pages side by side
    idx = step > 0 ? 0 : list.length; return true;
  }

  /* the voice */
  function say(text) {
    return new Promise((ok) => {
      const id = 'pod' + ++count + '-' + Date.now(), N = voice(); let mine = null, over = false;
      const done = (v) => { if (over) return; over = true; if (hush === done) hush = null; if (mine && window.__spoke === mine) window.__spoke = prev || (() => {}); ok(v); }, prev = window.__spoke; hush = done;
      if (N?.speak) { window.__spoke = mine = (x, good) => x === id ? done(!!good) : prev?.(x, good); try { N.speak(id, text, rate()); } catch { done(false); } return; }
      const sy = window.speechSynthesis; if (!sy || typeof SpeechSynthesisUtterance !== 'function') return done(false);
      kept = new SpeechSynthesisUtterance(text); kept.rate = rate(); kept.onend = () => done(true); kept.onerror = (e) => done(e.error === 'interrupted' || e.error === 'canceled' ? null : false); sy.cancel(); sy.speak(kept);
    });
  }
  function quiet() { run = null; const d = hush; hush = null; try { voice()?.hush ? voice().hush() : window.speechSynthesis?.cancel(); } catch { /* silent already */ } d?.(null); }

  async function play() {
    const me = run = {}; let blank = 0; if (until && Date.now() > until) setNap(0); awake(true); draw();
    try {
      while (run === me) {
        if (!R.id || R.id !== book || !R.x) return stop();
        await settle(); if (run !== me) return;
        const s = list[idx];
        if (!s) {
          if (list.length) blank = 0; else if (++blank > BLANK) { stop(); return toast('There are no words to read aloud here'); }
          const on = await cross(1); if (run !== me) return; if (!on) { stop(); return toast('That was the last page'); } continue;
        }
        blank = 0;
        if ((until && Date.now() > until) || (end && s.p >= end)) { setNap(0); stop(); return; }
        if (!onScreen(s)) { await seek(s.p, s.o); if (run !== me) return; if (inBook() && tag !== R.spans) continue; } else seen = spot();
        light(s); draw();
        const ok = await say(s.say); if (run !== me) return; if (ok === null) continue;
        if (!ok) { stop(); return toast('No reading voice is ready on this device. Check Text-to-speech in its settings.'); }
        idx++;
      }
    } catch (e) { console.warn('podcast', e); if (run === me) { stop(); toast('Reading aloud stopped. Press play to try again.'); } }
  }

  /* the bar */
  const btn = (cls, label, fn, inner) => { const b = h('button', { type: 'button', class: cls, 'aria-label': label, onclick: fn }); b.innerHTML = inner; return b; };
  function build() {
    css(); if (bar?.isConnected) return; $('podcastBar')?.remove();
    ui = { title: h('b', {}), where: h('small', {}), play: btn('pod-play', 'Pause', () => want ? pause() : resume(), PAUSE), speed: btn('pod-speed', 'Reading speed', () => setSpeed(), ''), nap: btn('pod-nap', 'Sleep timer', cycleNap, '') };
    bar = h('div', { id: 'podcastBar', role: 'region', 'aria-label': 'Reading aloud', hidden: true },
      h('div', { class: 'pod-row' }, h('div', { class: 'pod-say' }, ui.title, ui.where), btn('pod-x', 'Stop reading aloud', () => stop(), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>')),
      h('div', { class: 'pod-row pod-keys' }, btn('pod-back', 'Back about 15 seconds', () => skip(-STEP), '−15s'), ui.play, btn('pod-on15', 'Forward about 15 seconds', () => skip(STEP), '+15s'), ui.speed, ui.nap));
    bar.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') e.stopPropagation(); }); // the space bar presses the button here, it does not turn the page
    ($('rd') || document.body).append(bar);
  }
  function draw() {
    if (!active || !ui) return; const s = list[idx], p = s?.p || R.pos.p;
    ui.title.textContent = name(); ui.where.textContent = `Page ${p} of ${R.N}` + (list.length ? ` · sentence ${Math.min(idx + 1, list.length)} of ${list.length}` : '');
    if (ui.play._on !== want) { ui.play._on = want; ui.play.innerHTML = want ? PAUSE : PLAY; ui.play.setAttribute('aria-label', want ? 'Pause' : 'Play'); }
    ui.speed.textContent = rate() + '×'; ui.speed.setAttribute('aria-label', `Reading speed ${rate()}×`);
    ui.nap.textContent = nap ? NAPS[nap] || nap + 'm' : 'Sleep: Off'; ui.nap.classList.toggle('on', !!nap); ui.nap.setAttribute('aria-label', nap === 'ch' ? 'Sleep timer: stops at the end of the chapter' : nap ? `Sleep timer: stops after ${nap} minutes` : 'Sleep timer: off');
    const m = navigator.mediaSession; if (m) try { m.playbackState = want ? 'playing' : 'paused'; } catch { /* fine */ }
  }
  const resized = () => { seen = null; }; // the pages are laid out anew: the voice keeps its place
  function show(on) { // the page gives up the room the player needs, so no line is ever read behind it
    const rd = $('rd'), bot = $('bot'); bar.hidden = !on; rd?.classList.toggle('pod-on', on); watch?.disconnect(); watch = null; removeEventListener('resize', resized);
    if (on) {
      rd?.style.setProperty('--pod-h', bar.offsetHeight + 'px'); const up = () => rd?.style.setProperty('--pod-up', Math.max(0, (bot?.offsetHeight || 0) - (parseFloat(getComputedStyle(rd).getPropertyValue('--sb')) || 0)) + 'px');
      if (bot && window.ResizeObserver) { watch = new ResizeObserver(up); watch.observe(bot); } if (rd) up(); addEventListener('resize', resized);
    }
    dispatchEvent(new Event('resize'));
  }
  function media(on) { // buttons on the lock screen and on headphones, where the browser offers them
    const m = navigator.mediaSession; if (!m) return;
    try { m.metadata = on && window.MediaMetadata ? new MediaMetadata({ title: name(), artist: S?.books?.get(book)?.author || 'Nightstand', album: 'Nightstand' }) : null; if (!on) m.playbackState = 'none'; } catch { /* fine */ }
    for (const [k, f] of Object.entries({ play: resume, pause, seekbackward: () => skip(-STEP), seekforward: () => skip(STEP), stop: () => stop() })) try { m.setActionHandler(k, on ? f : null); } catch { /* not offered here */ }
  }

  /* what the app and the buttons use */
  async function start() {
    if (active) return resume(); if (!R.id || !R.x) return;
    const me = book = R.id; active = want = true; list = []; idx = 0; tag = null; seen = null; setNap(ctx.getNap?.() || 0); $('rd')?.classList.add('clean');
    R.speak = { pod: true, get until() { return until; }, set until(v) { until = v; }, get end() { return end; }, set end(v) { end = v; } };
    build(); draw(); show(true); media(true); await new Promise((r) => setTimeout(r, 240)); // until the pages stand in their new size
    if (active && book === me && want && !run) await play();
  }
  function pause() { if (!active) return; want = false; quiet(); awake(false); draw(); }
  function resume() { if (!active) return start(); if (want && run) return; want = true; draw(); chain = chain.then(() => { if (active && want && !run) play(); }); }
  function stop() {
    if (!active) return; active = want = false; if (R.speak?.pod) R.speak = null; quiet(); awake(false); unlight(); list = []; tag = null; until = end = 0; nap = 0; ctx.setNap?.(0); media(false); if (bar) show(false); ctx.onStop?.();
  }
  function skip(d) {
    if (!active || !d) return; quiet();
    chain = chain.then(async () => {
      if (!active || run) return; await settle(); let to = idx + d;
      for (let i = 0; active && i < BLANK && (to < 0 || to >= list.length); i++) { const back = to < 0, over = back ? to : 0; if (!await cross(back ? -1 : 1)) { to = back ? 0 : Math.max(0, list.length - 1); break; } to = back ? list.length + over : 0; }
      if (!active) return; idx = Math.max(0, Math.min(list.length - 1, to)); const s = list[idx];
      if (want) { if (!run) play(); } else if (s) { if (!onScreen(s)) await seek(s.p, s.o); if (active && (!inBook() || tag === R.spans)) light(s); draw(); }
    }).catch((e) => console.warn('podcast', e));
  }
  function setSpeed(v) { // a speed, or none for the next one
    const now = rate(); ownRate = SPEEDS.includes(+v) ? +v : SPEEDS.find((x) => x > now + .001) || SPEEDS[0]; ctx.setRate?.(ownRate); draw();
    if (run && hush) { const d = hush; hush = null; try { voice()?.hush ? voice().hush() : window.speechSynthesis?.cancel(); } catch { /* fine */ } d(null); } // this sentence again, at the new speed
    return ownRate;
  }
  function chapterEnd() { const p = list[idx]?.p || R.pos.p, t = R.toc || []; return t.some((x) => x.p <= p) ? t.find((x) => x.p > p)?.p || R.N + 1 : 0; }
  function setNap(v) { end = v === 'ch' ? chapterEnd() : 0; nap = v === 'ch' && !end ? 0 : v || 0; until = nap > 0 ? Date.now() + nap * 6e4 : 0; ctx.setNap?.(nap); draw(); return nap; }
  function cycleNap() { return setNap({ 0: 15, 15: 30, 30: chapterEnd() ? 'ch' : 0, ch: 0 }[nap] ?? 0); }

  return { start, pause, resume, stop, skip, setSpeed, setNap, cycleNap, isActive: () => active, isPlaying: () => active && want };
}
