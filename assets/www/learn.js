// Offline Course reader ("Learn": 280 lessons in 27 parts, interactive charts and payoff pictures).
// Loaded lazily when the owner opens Course from the library header. Uses a shadow root so no CSS leaks either way.
import { dropItem, lessonAt, live, markLesson, paintLesson, rangeOf, spotOf } from './more.js';

const two = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
const dayNum = (s) => { const [y, m, d] = s.split('-'); return Date.UTC(+y, +m - 1, +d) / 864e5; };
const learnDay = (plus = 0) => { const d = new Date(Date.now() - 6 * 36e5); d.setDate(d.getDate() + plus); return iso(d); };
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const THEMES = {
  paper:  ['#eceae4', '#f7f5f0', '#e3dfd5', '#1d1c1a', '#5f5b55', '#cfccc3', '#157347', '#b91c1c', '#2b5876', '#fff', '#1f66c9', '#c2570c', false],
  white:  ['#ffffff', '#f4f4f4', '#eaeaea', '#141414', '#595959', '#dcdcdc', '#157347', '#b91c1c', '#2b5876', '#fff', '#1f66c9', '#c2570c', false],
  sepia:  ['#f1e4c8', '#f8efda', '#e7d5b0', '#46351f', '#6d583d', '#d8c59f', '#156b40', '#a82020', '#7a4a1c', '#fff', '#20568a', '#a44a0c', false],
  night:  ['#1b1c1e', '#282a2d', '#32353a', '#c9c6bf', '#9b9790', '#3a3c40', '#34d399', '#f87171', '#8fb8d4', '#13202a', '#6ea8ff', '#f0924a', true],
  black:  ['#000000', '#161616', '#222222', '#b3b0a9', '#918e88', '#2c2c2c', '#34d399', '#f87171', '#8fb8d4', '#13202a', '#6ea8ff', '#f0924a', true],
  kindle: ['#dddcd6', '#e9e8e3', '#d0cfc7', '#1c1c1c', '#4a4a45', '#aeada6', '#1c1c1c', '#50504b', '#2a2a2a', '#fff', '#1c1c1c', '#5e5e59', false],
  ink:    ['#ffffff', '#ffffff', '#efefef', '#000000', '#333333', '#777777', '#000000', '#444444', '#000000', '#fff', '#000000', '#555555', false],
};
const FONTS = {
  Literata: 'Literata, serif',
  Merriweather: 'Merriweather, serif',
  Lora: 'Lora, serif',
  Atkinson: '"Atkinson Hyperlegible", system-ui, sans-serif',
  System: 'system-ui, sans-serif',
};

const CSS = `
:host{position:fixed;inset:0;z-index:10;display:block;background:var(--bg);color:var(--ink);font:16px/1.5 var(--sans);overflow:hidden;
  --sans:"Learn Sans","Atkinson Hyperlegible",system-ui,sans-serif;--serif:var(--ff,"Learn Serif",Literata,Georgia,serif);
  --sp:cubic-bezier(0.2,0,0,1)}
:host([hidden]){display:none!important}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
button,input{font:inherit;color:inherit}button{background:none;border:0;padding:0;cursor:pointer}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.shell{position:absolute;inset:0;display:flex;flex-direction:column;background:var(--bg);overflow:hidden}
.top{flex:none;display:flex;align-items:center;gap:4px;min-height:52px;padding:calc(6px + var(--st,0px)) calc(8px + var(--sr,0px)) 6px calc(8px + var(--sl,0px));
  background:var(--bg);border-bottom:1px solid var(--line);z-index:2}
.top b{flex:1;font:650 17px/1.2 var(--ff,Literata,serif);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
.ic{width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:50%}
.ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ic:active{background:var(--soft)}
.scroll{flex:1;overflow-y:auto;overflow-x:clip;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
  padding:16px calc(max(16px,var(--m,20px)) + var(--sr,0px)) calc(96px + var(--sb,0px)) calc(max(16px,var(--m,20px)) + var(--sl,0px))}
.in{width:100%;max-width:740px;margin:0 auto}
.enter{animation:lnIn .2s var(--sp) both}
@keyframes lnIn{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
.slide-r{animation:lnR .22s var(--sp) both}
@keyframes lnR{from{opacity:0;transform:translate3d(18px,0,0)}to{opacity:1;transform:none}}
.slide-l{animation:lnL .22s var(--sp) both}
@keyframes lnL{from{opacity:0;transform:translate3d(-18px,0,0)}to{opacity:1;transform:none}}
:host([data-paper=ink]) *,:host([data-paper=ink]) *::before,:host([data-paper=ink]) *::after{animation:none!important;transition:none!important;box-shadow:none!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}

/* Course home */
.hero{width:100%;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 18px 16px;margin:4px 0 18px;display:block}
.hero:active{background:var(--soft)}
.hero .ey{font:600 12px/1.2 var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--acc);margin-bottom:6px}
.hero h2{font:650 24px/1.2 var(--serif);margin:0 0 8px;overflow-wrap:anywhere}
.hero p{margin:0 0 14px;color:var(--mute);font-size:15px;line-height:1.45}
.hero .cta{display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:0 18px;border-radius:21px;background:var(--acc);color:var(--on);font:600 14.5px/1 var(--sans)}
.hero .dn{margin-top:12px;font-size:13px;line-height:1.4;color:var(--mute);overflow-wrap:anywhere}
.prog-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:14px;color:var(--mute);margin-bottom:6px}
.prog-row b{color:var(--ink)}
.bar{height:5px;border-radius:3px;background:var(--line);overflow:hidden;margin-bottom:6px}
.bar i{display:block;height:100%;background:var(--acc);border-radius:3px}
.sync-note{font-size:12.5px;color:var(--mute);margin:0 0 16px;line-height:1.4}
.find{width:100%;min-height:44px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:0 14px;font-size:16px;margin:0 0 12px}
.parts{border-top:1px solid var(--line)}
.parts details{border-bottom:1px solid var(--line)}
.parts summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:13px 2px;font:600 15.5px/1.3 var(--sans)}
.parts summary::-webkit-details-marker{display:none}
.parts summary .pn{flex:1;overflow-wrap:anywhere}
.parts summary .pc{font:500 13px/1 var(--sans);color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}
.parts summary .chv{width:16px;height:16px;flex:none;color:var(--mute);transition:transform .18s var(--sp)}
.parts details[open] summary .chv{transform:rotate(90deg)}
.li{width:100%;display:flex;align-items:flex-start;gap:10px;text-align:left;padding:10px 4px 10px 2px;border-top:1px solid color-mix(in srgb,var(--line) 60%,transparent);color:var(--ink)}
.li:active{background:var(--soft)}
.li i{font:500 13px/1.45 var(--sans);font-style:normal;color:var(--mute);min-width:26px;font-variant-numeric:tabular-nums}
.li .lt{flex:1;font-size:15px;line-height:1.38;overflow-wrap:anywhere}
.li .lt small{display:block;font-size:12.5px;color:var(--mute);margin-top:2px}
.li em{font:600 11px/1 var(--sans);font-style:normal;text-transform:uppercase;letter-spacing:.04em;padding:2px 6px;border-radius:6px;background:var(--acc);color:var(--on);margin-left:6px;vertical-align:middle}
.li u{text-decoration:none;color:var(--good);font-weight:700;min-width:18px;text-align:right;line-height:1.4;opacity:0}
.li.ok u{opacity:1}
.li.td .lt{font-weight:600}
.empty{color:var(--mute);padding:20px 0;text-align:center;font-size:15px}

.sel-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(22px + var(--sb,0px));z-index:20;background:var(--card);border:1px solid var(--line);border-radius:24px;box-shadow:0 4px 18px #0004;display:flex;align-items:center;padding:4px 8px;gap:2px}
.sel-bar[hidden]{display:none!important}.sel-bar{flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 20px)}.sel-bar .d{padding:0;width:42px}.sel-bar .d i{display:block;width:24px;height:24px;margin:auto;border-radius:50%;border:1px solid #0003}
.sel-bar button{min-height:42px;padding:0 14px;font:700 14.5px/1 var(--sans);border-radius:20px;color:var(--ink)}
.sel-bar button:active{background:var(--soft)}
`;

// The lesson itself sits in the normal page (shown through a <slot>): Android cannot select words inside a shadow root
const LESSON_CSS = `
:where(.ln),:where(.ln) *{box-sizing:border-box;min-width:0}
:where(.ln) button,:where(.ln) input{font:inherit;color:inherit}:where(.ln) button{background:none;border:0;padding:0;cursor:pointer}
/* Lesson */
.ln{font:var(--fs,18px)/var(--lh,1.6) var(--ff,Literata,serif);overflow-wrap:break-word;-webkit-user-select:text;user-select:text}
.ln-meta{font:500 13px/1.4 var(--sans);color:var(--mute);margin:0 0 8px}
.ln-back{display:inline-flex;align-items:center;gap:6px;font:500 13.5px/1.3 var(--sans);color:var(--acc);margin:0 0 12px;text-align:left;text-decoration:underline;text-underline-offset:3px;min-height:36px}
.ln h1{font:650 1.65em/1.18 var(--serif);letter-spacing:-.015em;margin:4px 0 8px}
.ln-i{font-size:1.05em;color:var(--mute);margin:0 0 18px;line-height:1.48}
.ln-tick{display:inline-flex;align-items:center;gap:9px;font:600 14.5px/1 var(--sans);padding:10px 16px 10px 12px;min-height:44px;border-radius:22px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin:0 0 22px}
.ln-tick svg{width:20px;height:20px;fill:none;stroke:var(--mute);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ln-tick[aria-pressed=true]{border-color:var(--good)}
.ln-tick[aria-pressed=true] svg{stroke:var(--good)}
.ln h3{font:650 1.18em/1.3 var(--serif);margin:1.7em 0 .45em}
.ln p{margin:0 0 .85em}
.ln ul{margin:0 0 .95em;padding-left:1.3em}
.ln li{margin:0 0 .35em}
.ln-f{margin:1.1em 0 1.3em;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:14px 0 10px;font-family:var(--sans)}
.ln-f>p{font-size:1.02em;font-weight:600;line-height:1.4;margin:0 0 10px}
.ln-f dl{display:grid;grid-template-columns:minmax(100px,36%) 1fr;gap:6px 14px;margin:0;font-size:.86em;line-height:1.45}
.ln-f dt{color:var(--mute)}.ln-f dd{margin:0}.ln-f .w{grid-column:1/-1}
.ln-t{overflow-x:auto;max-width:100%;margin:.9em 0 1.2em;-webkit-overflow-scrolling:touch}
.ln-t table{width:100%;border-collapse:collapse;font:400 .84em/1.4 var(--sans);font-variant-numeric:tabular-nums}
.ln-t th,.ln-t td{text-align:left;padding:8px 12px 8px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 75%,transparent);vertical-align:top}
.ln-t th{font-weight:600;color:var(--mute)}
.ln-k{font:600 1.12em/1.42 var(--serif);margin:1.6em 0;padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.ln-q{border-bottom:1px solid color-mix(in srgb,var(--line) 75%,transparent);padding:10px 0}
.ln-q summary{cursor:pointer;font-weight:600;padding:4px 0}
.ln-q p{margin:8px 0 2px;color:var(--mute)}
.ln-pic{margin:1.2em 0 1.5em;font-family:var(--sans)}
.ln-pic svg{width:100%;height:auto;display:block;overflow:visible}
.ln-pic path.g{fill:var(--good);opacity:.14}.ln-pic path.r{fill:var(--bad);opacity:.14}
.ln-pic .gl,.ln-pic .rl{fill:none;stroke-width:2.4;stroke-linejoin:round}.ln-pic .gl{stroke:var(--good)}.ln-pic .rl{stroke:var(--bad)}
.ln-pic .z{stroke:var(--line)}.ln-pic .ln-v{stroke:var(--mute);stroke-dasharray:3 4;opacity:.65}
.ln-pic .ln-dot{fill:var(--ink);stroke:var(--bg);stroke-width:2}
.ln-pic input{width:100%;margin:10px 0 6px;accent-color:var(--ink);height:28px;cursor:pointer}
.ln-pic figcaption{font-size:14px;line-height:1.45}.ln-pic output{font-weight:600}.ln-pic .good{color:var(--good)}.ln-pic .bad{color:var(--bad)}.ln-pic .mute{color:var(--mute)}
.ln-ch-ph,ln-chart{display:block;width:100%;max-width:100%;min-height:290px;margin:20px 0 26px}
.ln-ch-ph{border-radius:10px;background:color-mix(in srgb,var(--card) 70%,transparent);border:1px solid color-mix(in srgb,var(--line) 50%,transparent);display:grid;place-items:center;color:var(--mute);font:500 13px/1 var(--sans)}
.ln-nav{display:flex;justify-content:space-between;gap:10px;margin:30px 0 0;font-family:var(--sans)}
.ln-nav button{min-height:46px;padding:0 16px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:600 14.5px/1 var(--sans)}
.ln-nav button.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ln-foot{margin:28px 0 0;font:400 12.5px/1.45 var(--sans);color:var(--mute)}
@media (max-width:520px){.ln-f dl{grid-template-columns:1fr;gap:0}.ln-f dd{margin-bottom:8px}.ln h1{font-size:1.45em}}
`;

const I_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const I_AA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 18L8 6l5.5 12M4.5 14h7M21 18v-7M21 14.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/></svg>';
const I_CHV = '<svg class="chv" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const I_CHK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="m7.8 12.2 2.9 2.9 5.5-5.8"/></svg>';

let ctx = null, host = null, shadow = null, shell = null, topTitle = null, topBack = null, scroller = null, content = null, selBar = null, explainBtn = null;
let course = null, flat = [], idMap = new Map(), partCache = new Map();
let chartsReady = null, view = null, lessonId = null, io = null, scrollT = null, openSets = new Set(), query = '', selData = null, obs = null;

function ensureFonts() {
  if (document.getElementById('ln-fonts')) return;
  const st = document.createElement('style');
  st.id = 'ln-fonts';
  st.textContent = '@font-face{font-family:"Learn Sans";src:url("learn/fonts/sans.woff2") format("woff2");font-weight:400 700;font-display:swap}'
    + '@font-face{font-family:"Learn Serif";src:url("learn/fonts/serif.woff2") format("woff2");font-weight:400 600;font-display:swap}';
  st.textContent += LESSON_CSS;
  document.head.append(st);
}

function loadCharts() {
  if (window.customElements?.get('ln-chart')) return Promise.resolve();
  return chartsReady ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'learn/charts.js';
    s.onload = () => ok();
    s.onerror = () => { chartsReady = null; no(new Error('charts')); };
    document.head.append(s);
  });
}

async function loadCourse() {
  if (course) return course;
  const r = await fetch('learn/course.json');
  if (!r.ok) throw new Error('course');
  course = await r.json();
  flat = []; idMap.clear();
  course.parts.forEach((part, pi) => {
    part.l.forEach((meta) => {
      const idx = flat.length;
      const item = { id: meta[0], title: meta[1], idea: meta[2], mins: meta[3], part: part.p, file: part.f, pi, idx };
      flat.push(item);
      idMap.set(item.id, item);
    });
  });
  return course;
}

async function loadPart(file) {
  if (partCache.has(file)) return partCache.get(file);
  const r = await fetch('learn/' + file);
  if (!r.ok) throw new Error('part');
  const data = await r.json();
  partCache.set(file, data);
  return data;
}

// Single cfg-like record synced via cloud.js (o.learn)
function readState() {
  const raw = ctx.S.marks.get('cfg-learn') || {};
  const done = raw.done && typeof raw.done === 'object' ? { ...raw.done } : {};
  const ts = raw.ts && typeof raw.ts === 'object' ? { ...raw.ts } : {};
  const pos = raw.pos && typeof raw.pos === 'object' ? { ...raw.pos } : {};
  let at = raw.at && idMap.has(raw.at.id) && /^\d{4}-\d\d-\d\d$/.test(raw.at.day) ? { id: raw.at.id, day: raw.at.day } : null;
  if (!at && flat.length) at = { id: flat[0].id, day: learnDay() };
  return { done, ts, pos, at };
}

function nextTs(s, k) {
  const prev = s.ts[k] || 0;
  return Math.max(Date.now(), prev + 1);
}

async function saveState(s, sync = true) {
  let updated = 0;
  for (const v of Object.values(s.ts)) if (v > updated) updated = v;
  for (const v of Object.values(s.pos)) if (v?.[1] > updated) updated = v[1];
  const rec = { t: 'cfg', book: '-', ...(s.at ? { at: s.at } : {}), done: s.done, ts: s.ts, pos: s.pos, updated };
  await ctx.S.save0('marks', 'cfg-learn', rec, true);
  if (sync) ctx.syncSoon?.();
}

function todayIdx(s) {
  if (!flat.length) return 0;
  const base = s.at ? idMap.get(s.at.id)?.idx ?? 0 : 0;
  const diff = dayNum(learnDay()) - dayNum(s.at ? s.at.day : learnDay());
  return Math.min(flat.length - 1, Math.max(0, base + diff));
}

// What to offer now: today's lesson until it is done, then the next one not done (after today's first, then any left behind); null = all done
function offered(s) {
  const t = todayIdx(s), left = (it) => !(it.id in s.done);
  return left(flat[t]) ? flat[t] : flat.slice(t + 1).find(left) || flat.find(left) || null;
}

function paintGo(b, it, s) {
  const o = offered(s), t = flat[todayIdx(s)];
  b.hidden = !o || o === it || t === it;
  if (b.hidden) return;
  b.textContent = `${o === t ? "Go to today's lesson" : 'Next lesson'}: ${o.title}`;
  b.onclick = () => openLesson(o.id);
}

function goOn(s, idx) {
  if (idx >= todayIdx(s) && idx + 1 < flat.length) {
    s.at = { id: flat[idx + 1].id, day: learnDay(1) };
    s.ts['@'] = nextTs(s, '@');
  }
}

function readDisplay() {
  let d = {};
  try { d = { ...ctx.getDisplay?.(), ...JSON.parse(localStorage.getItem('ns-display') || '{}') }; } catch { d = ctx.getDisplay?.() || {}; }
  return d;
}

function applyTheme() {
  if (!host) return;
  const d = readDisplay();
  const paper = THEMES[d.paper] ? d.paper : 'paper';
  const [bg, card, soft, ink, mute, line, good, bad, acc, on, ca, cb, dk] = THEMES[paper];
  host.dataset.paper = paper;
  const st = host.style;
  st.setProperty('--bg', bg); st.setProperty('--card', card); st.setProperty('--soft', soft);
  st.setProperty('--ink', ink); st.setProperty('--mute', mute); st.setProperty('--line', line);
  st.setProperty('--good', good); st.setProperty('--bad', bad); st.setProperty('--acc', acc); st.setProperty('--on', on);
  st.setProperty('--fs', (d.size || 18) + 'px'); st.setProperty('--lh', String(d.lh || 1.6));
  st.setProperty('--ff', FONTS[d.font] || FONTS.Literata); st.setProperty('--m', (d.m || 20) + 'px');
  const rs = getComputedStyle(document.documentElement);
  for (const k of ['--st', '--sr', '--sb', '--sl']) st.setProperty(k, rs.getPropertyValue(k) || '0px');
  host.querySelectorAll('ln-chart').forEach((c) => {
    if (paper === 'ink' || paper === 'kindle') { c.style.setProperty('--ca', ca); c.style.setProperty('--cb', cb); }
    else { c.style.removeProperty('--ca'); c.style.removeProperty('--cb'); }
    c.theme?.();
    if (dk) c.setAttribute('dk', ''); else c.removeAttribute('dk');
  });
}

function hideSel() {
  selData = null;
  if (selBar) selBar.hidden = true;
}

function checkSel() {
  if (view !== 'lesson' || !lessonId) return hideSel();
  const sl = document.getSelection(), text = sl && !sl.isCollapsed ? String(sl).replace(/\s+/g, ' ').trim() : '', node = sl?.anchorNode;
  if (!text || !node || node === host || !host.contains(node)) return hideSel();
  const el = node.nodeType === 1 ? node : node.parentElement;
  const block = el?.closest('p,li,dd,dt,td,th,h1,h3,summary,figcaption,.say') || content;
  const full = (block?.textContent || '').replace(/\s+/g, ' ').trim();
  const idx = full.indexOf(text);
  const meta = idMap.get(lessonId);
  selData = {
    text,
    meta: {
      title: meta?.title || '',
      author: '',
      chapter: meta?.part || '',
      about: meta?.idea || '',
      before: idx >= 0 ? full.slice(Math.max(0, idx - 700), idx).trim() : '',
      after: idx >= 0 ? full.slice(idx + text.length, idx + text.length + 500).trim() : '',
    },
  };
  explainBtn.hidden = typeof window.__explain !== 'function'; { const b = host.querySelector('.ln-body'), at = b && spotOf(b, sl.getRangeAt(0)); offBtn.hidden = !at || !lessonAt(b, lessonId, at).length; }
  selBar.hidden = false;
}

let offBtn;
const paint = () => paintLesson(view === 'lesson' ? host?.querySelector('.ln-body') : null, lessonId);
let tapAt = 0;
function tapMark(e) { // a tap on marked words chooses them, so they can be changed or taken off
  const b = host.querySelector('.ln-body'); if (view !== 'lesson' || !b || e.timeStamp === tapAt || !document.getSelection()?.isCollapsed || e.composedPath().some((x) => /^(BUTTON|INPUT|SUMMARY|LN-CHART|A)$/.test(x.tagName))) return; tapAt = e.timeStamp;
  const c = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (!c || !b.contains(c.startContainer)) return;
  for (const [, v] of live('lesson')) if (v.l === lessonId) { const r = rangeOf(b, v); if (r && [...r.getClientRects()].some((q) => e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom)) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(r); return checkSel(); } }
}
function clearCharts() {
  if (io) { io.disconnect(); io = null; }
  host?.querySelectorAll('ln-chart').forEach((c) => c.remove());
}

function mountChart(ph) {
  if (!ph.isConnected) return;
  const c = document.createElement('ln-chart');
  const d = readDisplay();
  const paper = THEMES[d.paper] ? d.paper : 'paper';
  if (paper === 'ink' || paper === 'kindle') {
    c.style.setProperty('--ca', THEMES[paper][10]);
    c.style.setProperty('--cb', THEMES[paper][11]);
  }
  c.setAttribute('k', ph.dataset.k || '');
  c.setAttribute('p', ph.dataset.p || '{}');
  ph.replaceWith(c);
}

async function setupCharts(container) {
  const nodes = [...container.querySelectorAll('ln-chart')];
  if (!nodes.length) return;
  const phs = nodes.map((el) => {
    const ph = document.createElement('div');
    ph.className = 'ln-ch-ph';
    ph.dataset.k = el.getAttribute('k') || '';
    ph.dataset.p = el.getAttribute('p') || '{}';
    ph.textContent = 'Chart';
    el.replaceWith(ph);
    return ph;
  });
  try { await loadCharts(); } catch { phs.forEach((p) => { p.textContent = 'Chart unavailable'; }); return; }
  if (view !== 'lesson' || !container.isConnected) return;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((ents) => {
      for (const e of ents) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        mountChart(e.target);
      }
    }, { root: scroller, rootMargin: '400px 0px' });
    phs.forEach((ph) => io.observe(ph));
  } else {
    phs.forEach(mountChart);
  }
}

function bindPayoffPictures(container) {
  container.querySelectorAll('.ln-pic input').forEach((r) => {
    r.addEventListener('input', function () {
      const b = this.closest('.ln-pic');
      const d = JSON.parse(b.dataset.p);
      const x = +this.value;
      let t = 0;
      d.l.forEach((g) => { t += g[3] * ((g[0] === 'F' ? x : Math.max(0, g[0] === 'C' ? x - g[1] : g[1] - x)) - g[2]); });
      t = Math.round(t * d.q);
      const fmt = (v) => Math.abs(v).toLocaleString('en-IN');
      const m = b.querySelector('.ln-dot'), l = b.querySelector('.ln-v');
      const X = (x - d.a) / (d.b - d.a) * 600, Y = 110 - t / d.m * 92;
      m.setAttribute('cx', X); m.setAttribute('cy', Y); l.setAttribute('x1', X); l.setAttribute('x2', X);
      const o = b.querySelector('output');
      o.className = t > 0 ? 'good' : t < 0 ? 'bad' : '';
      o.textContent = t === 0 ? 'exactly even' : (t > 0 ? 'you make ₹' : 'you lose ₹') + fmt(t);
      b.querySelector('.ln-x').textContent = fmt(x);
    });
  });
}

function saveScrollNow(id, sync = false) {
  if (!id || view !== 'lesson' || !scroller) return;
  const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  if (max < 40) return;
  const f = Math.round(Math.max(0, Math.min(1, scroller.scrollTop / max)) * 1000) / 1000;
  const s = readState();
  const prev = s.pos[id];
  if (prev && Math.abs(prev[0] - f) < 0.01) return;
  const at = Math.max(Date.now(), (prev?.[1] || 0) + 1);
  s.pos[id] = [f, at];
  saveState(s, sync);
}

function anim(cls) {
  if (!content) return;
  content.classList.remove('enter', 'slide-r', 'slide-l');
  void content.offsetWidth;
  if (cls) content.classList.add(cls);
}

function ensureHost() {
  if (host) return;
  ensureFonts();
  host = document.getElementById('learn');
  shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = CSS;
  shell = document.createElement('div');
  shell.className = 'shell';
  const top = document.createElement('header');
  top.className = 'top';
  topBack = document.createElement('button');
  topBack.className = 'ic'; topBack.setAttribute('aria-label', 'Back'); topBack.innerHTML = I_BACK;
  topBack.onclick = () => back();
  topTitle = document.createElement('b'); topTitle.textContent = 'Course';
  const aa = document.createElement('button');
  aa.className = 'ic'; aa.setAttribute('aria-label', 'Display settings'); aa.innerHTML = I_AA;
  aa.onclick = () => ctx.aaSheet?.();
  top.append(topBack, topTitle, aa);

  scroller = document.createElement('div');
  scroller.className = 'scroll';
  content = document.createElement('div');
  content.className = 'in';
  scroller.append(content);
  scroller.addEventListener('scroll', () => {
    hideSel();
    if (view !== 'lesson' || !lessonId) return;
    clearTimeout(scrollT);
    const id = lessonId;
    scrollT = setTimeout(() => saveScrollNow(id, false), 600);
  }, { passive: true });

  selBar = document.createElement('div');
  selBar.className = 'sel-bar'; selBar.hidden = true;
  const press = (e) => e.preventDefault();
  explainBtn = document.createElement('button');
  explainBtn.textContent = 'Explain';
  explainBtn.onpointerdown = press; explainBtn.onmousedown = press;
  explainBtn.onclick = () => {
    const d = selData;
    document.getSelection()?.removeAllRanges();
    hideSel();
    if (d && typeof window.__explain === 'function') window.__explain(d.text, d.meta);
  };
  const copyBtn = document.createElement('button');
  copyBtn.textContent = 'Copy';
  copyBtn.onpointerdown = press; copyBtn.onmousedown = press;
  copyBtn.onclick = () => {
    const d = selData;
    document.getSelection()?.removeAllRanges();
    hideSel();
    if (d) ctx.copy?.(d.text);
  };
  const spot = () => { const s = document.getSelection(), b = host.querySelector('.ln-body'); return b && s?.rangeCount && !s.isCollapsed ? spotOf(b, s.getRangeAt(0)) : null; };
  const add = (c, u) => { const at = spot(); if (!at) return ctx.toast?.('Choose words inside the lesson'); markLesson(host.querySelector('.ln-body'), lessonId, idMap.get(lessonId)?.title || '', at, c, u); document.getSelection()?.removeAllRanges(); hideSel(); paint(); };
  const tool = (label, html, f, cls = '') => { const b = document.createElement('button'); b.className = cls; b.setAttribute('aria-label', label); b.innerHTML = html; b.onpointerdown = press; b.onmousedown = press; b.onclick = f; return b; };
  offBtn = tool('Remove the mark', 'Remove', () => { const at = spot(), b = host.querySelector('.ln-body'); if (at) for (const [k] of lessonAt(b, lessonId, at)) dropItem('lesson', k); document.getSelection()?.removeAllRanges(); hideSel(); paint(); });
  selBar.append(explainBtn, copyBtn, ...[['y', 'yellow', '#f0c41b'], ['b', 'blue', '#5a9be0'], ['g', 'green', '#5fb870'], ['r', 'red', '#e0604f']].map(([c, l, x]) => tool('Highlight ' + l, `<i style="background:${x}"></i>`, () => add(c), 'd')), tool('Underline', '<span style="text-decoration:underline 3px #d1382c;text-underline-offset:4px">U</span>', () => add('r', 1)), offBtn);
  content.addEventListener('click', (e) => tapMark(e)); host.addEventListener('click', (e) => tapMark(e));

  shell.append(top, scroller, selBar);
  shadow.append(style, shell);

  document.addEventListener('selectionchange', () => { if (!host.hidden && view === 'lesson') checkSel(); });
  // press and hold picks a word: Android does not always do it by itself (the reader does the same)
  let hold = null;
  const pick = (x, y) => {
    if (host.hidden || view !== 'lesson' || String(document.getSelection() || '').trim()) return;
    const c = document.caretRangeFromPoint?.(x, y), n = c?.startContainer, s = document.getSelection(); if (n?.nodeType !== 3 || !host.contains(n)) return;
    s.collapse(n, c.startOffset); s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); checkSel();
  };
  const letGo = () => { clearTimeout(hold?.t); hold = null; };
  host.addEventListener('pointerdown', (e) => { letGo(); if (!e.isPrimary || e.pointerType === 'mouse' || e.target.closest?.('button,input,summary,ln-chart,svg')) return; const { clientX: x, clientY: y } = e; hold = { x, y, t: setTimeout(() => pick(x, y), 640) }; });
  host.addEventListener('pointermove', (e) => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) letGo(); });
  host.addEventListener('pointerup', letGo); host.addEventListener('contextmenu', () => { const at = hold; if (at) setTimeout(() => pick(at.x, at.y), 80); });
  scroller.addEventListener('scroll', letGo, { passive: true });
  obs = new MutationObserver(() => { if (!host.hidden) applyTheme(); });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-paper'] });
  document.getElementById('sheet')?.addEventListener('click', () => { if (!host.hidden) setTimeout(applyTheme, 0); });
}

function renderList(listEl, s, tIdx) {
  const q = query.trim().toLowerCase();
  const todayId = flat[tIdx]?.id;
  if (q) {
    const hits = flat.filter((it) => it.title.toLowerCase().includes(q) || it.idea.toLowerCase().includes(q) || it.part.toLowerCase().includes(q));
    if (!hits.length) {
      listEl.innerHTML = '<p class="empty">No lessons match that search.</p>';
      return;
    }
    listEl.replaceChildren(...hits.map((it) => makeRow(it, s, todayId, true)));
    return;
  }
  const nodes = course.parts.map((part, pi) => {
    const d = document.createElement('details');
    d.dataset.p = String(pi);
    const hasToday = part.l.some((m) => m[0] === todayId);
    d.open = openSets.size ? openSets.has(pi) : hasToday;
    d.ontoggle = () => { if (d.open) openSets.add(pi); else openSets.delete(pi); };
    const sum = document.createElement('summary');
    const doneCount = part.l.filter((m) => m[0] in s.done).length;
    sum.innerHTML = `<span class="pn">${esc(part.p)}</span><span class="pc">${doneCount} of ${part.l.length}</span>${I_CHV}`;
    d.append(sum);
    for (const meta of part.l) d.append(makeRow(idMap.get(meta[0]), s, todayId, false));
    return d;
  });
  listEl.replaceChildren(...nodes);
}

function makeRow(it, s, todayId, showPart) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'li' + (it.id in s.done ? ' ok' : '') + (it.id === todayId ? ' td' : '');
  b.dataset.id = it.id;
  b.onclick = () => openLesson(it.id);
  const sub = showPart ? `<small>${esc(it.part)} · ~${it.mins} min</small>` : '';
  const td = it.id === todayId ? '<em>today</em>' : '';
  b.innerHTML = `<i>${it.idx + 1}</i><span class="lt">${esc(it.title)}${td}${sub}</span><u aria-label="${it.id in s.done ? 'done' : ''}">✓</u>`;
  return b;
}

function openHome(dir = 'enter') {
  clearTimeout(scrollT);
  if (view === 'lesson' && lessonId) saveScrollNow(lessonId, true);
  hideSel();
  clearCharts();
  view = 'home';
  lessonId = null;
  topTitle.textContent = 'Course';
  topBack.setAttribute('aria-label', 'Library');
  const s = readState();
  const tIdx = todayIdx(s);
  const it = offered(s), isToday = it === flat[tIdx];
  const doneCount = flat.filter((it) => it.id in s.done).length;
  const pct = flat.length ? Math.round(doneCount / flat.length * 100) : 0;
  const connected = ctx.File?.cloud?.connected?.() || false;

  const hero = document.createElement('button');
  hero.type = 'button';
  hero.className = 'hero';
  hero.onclick = () => openLesson((it || flat[0]).id);
  const savedPos = it && s.pos[it.id]?.[0] || 0;
  const cta = savedPos > 0.05 && savedPos < 0.95 ? 'Continue lesson' : 'Open lesson';
  hero.innerHTML = it
    ? `<div class="ey">${isToday ? "Today's lesson" : 'Next lesson'} · ${it.idx + 1} of ${flat.length}</div>`
      + `<h2>${esc(it.title)}</h2>`
      + `<p>${esc(it.idea)}</p>`
      + `<span class="cta">${cta} · ~${it.mins} min</span>`
      + (isToday ? '' : `<div class="dn">✓ Today's lesson is done: ${esc(flat[tIdx].title)}</div>`)
    : `<div class="ey">All ${flat.length} lessons done</div>`
      + '<h2>You finished the course</h2>'
      + '<p>Well done. Every lesson stays here, to read again whenever you like.</p>'
      + '<span class="cta">Start again at lesson 1</span>';

  const progRow = document.createElement('div');
  progRow.className = 'prog-row';
  progRow.innerHTML = `<span><b>${doneCount}</b> of ${flat.length} done (${pct}%)</span><span>${course.parts.length} parts</span>`;
  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('i'); fill.style.width = pct + '%'; bar.append(fill);
  const note = document.createElement('p');
  note.className = 'sync-note';
  note.textContent = (it ? 'A new lesson every morning at 6:00, and you can open any lesson at any time.' : 'You can open any lesson at any time.')
    + (connected ? ' Synced with your other devices.' : '');

  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'find';
  search.placeholder = 'Search lessons';
  search.setAttribute('aria-label', 'Search lessons');
  search.value = query;

  const listEl = document.createElement('div');
  listEl.className = 'parts';
  search.oninput = () => { query = search.value; renderList(listEl, readState(), todayIdx(readState())); };
  renderList(listEl, s, tIdx);

  host.replaceChildren(); content.replaceChildren(hero, progRow, bar, note, search, listEl);
  scroller.scrollTop = 0;
  anim(dir);
}

async function openLesson(id) {
  const it = idMap.get(id);
  if (!it) return openHome('slide-l');
  clearTimeout(scrollT);
  if (view === 'lesson' && lessonId && lessonId !== id) saveScrollNow(lessonId, true);
  hideSel();
  clearCharts();
  view = 'lesson';
  lessonId = id;
  topTitle.textContent = it.title;
  topBack.setAttribute('aria-label', 'Course');

  const wrap = document.createElement('article');
  wrap.className = 'ln';
  wrap.dataset.id = id;
  wrap.innerHTML = '<p class="ln-meta">Loading lesson…</p>';
  host.replaceChildren(wrap); content.replaceChildren(document.createElement('slot'));
  scroller.scrollTop = 0;
  anim('slide-r');

  let partData;
  try { partData = await loadPart(it.file); }
  catch { if (lessonId === id) wrap.innerHTML = '<p class="ln-meta">Could not open this lesson.</p>'; return; }
  if (view !== 'lesson' || lessonId !== id) return;

  const s = readState();
  const isDone = id in s.done;

  const topMeta = document.createElement('p');
  topMeta.className = 'ln-meta';
  topMeta.textContent = `Lesson ${it.idx + 1} of ${flat.length} · ${it.part} · about ${it.mins} min`;

  const goToday = document.createElement('button');
  goToday.type = 'button';
  goToday.className = 'ln-back';
  paintGo(goToday, it, s);

  const h1 = document.createElement('h1'); h1.textContent = it.title;
  const idea = document.createElement('p'); idea.className = 'ln-i'; idea.textContent = it.idea;

  const tick = document.createElement('button');
  tick.type = 'button';
  tick.className = 'ln-tick';
  tick.setAttribute('aria-pressed', String(isDone));
  tick.innerHTML = `${I_CHK}<span>${isDone ? 'Done, I got it' : 'Mark as done, I got it'}</span>`;
  tick.onclick = async () => {
    const cur = readState();
    cur.ts[id] = nextTs(cur, id);
    if (id in cur.done) delete cur.done[id];
    else { cur.done[id] = new Date().toISOString().slice(0, 16); goOn(cur, it.idx); }
    const nowOn = id in cur.done;
    tick.setAttribute('aria-pressed', String(nowOn));
    tick.lastElementChild.textContent = nowOn ? 'Done, I got it' : 'Mark as done, I got it';
    await saveState(cur, true);
    paintGo(goToday, it, cur);
  };

  const body = document.createElement('div');
  body.className = 'ln-body'; body.innerHTML = partData[id] || '';
  bindPayoffPictures(body);

  const nav = document.createElement('nav');
  nav.className = 'ln-nav';
  const prev = it.idx > 0 ? (() => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '← Previous';
    b.onclick = () => openLesson(flat[it.idx - 1].id);
    return b;
  })() : document.createElement('span');
  const nxt = document.createElement('button');
  nxt.type = 'button'; nxt.className = 'pri';
  if (it.idx + 1 < flat.length) {
    nxt.textContent = 'Next topic →';
    nxt.onclick = async () => {
      const cur = readState();
      goOn(cur, it.idx);
      await saveState(cur, true);
      openLesson(flat[it.idx + 1].id);
    };
  } else {
    nxt.textContent = 'Start again at lesson 1';
    nxt.onclick = () => openLesson(flat[0].id);
  }
  nav.append(prev, nxt);

  const foot = document.createElement('p');
  foot.className = 'ln-foot';
  foot.textContent = 'For learning only, not advice. The numbers in the examples are made up or rounded.';

  wrap.replaceChildren(...[topMeta, goToday, h1, idea, tick, body, nav, foot]);
  applyTheme();
  setupCharts(body); paint();

  const frac = s.pos[id]?.[0] || 0;
  if (frac > 0.01) {
    requestAnimationFrame(() => {
      if (lessonId !== id) return;
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      scroller.scrollTop = Math.round(max * frac);
    });
  }
}

export async function open(c) {
  ctx = c;
  ensureHost();
  applyTheme();
  host.hidden = false;
  document.getElementById('lib').inert = true;
  content.innerHTML = '<p class="empty">Loading course…</p>';
  try { await loadCourse(); }
  catch { content.innerHTML = '<p class="empty">Could not load the course.</p>'; return; }
  openHome('enter');
}

export function close() {
  if (!host || host.hidden) return;
  clearTimeout(scrollT);
  if (view === 'lesson' && lessonId) saveScrollNow(lessonId, true);
  hideSel();
  clearCharts();
  host.hidden = true;
  view = null;
  lessonId = null;
  document.getElementById('lib').inert = false;
}

export function back() {
  if (!host || host.hidden) return false;
  if (selBar && !selBar.hidden) {
    document.getSelection()?.removeAllRanges();
    hideSel();
    return true;
  }
  if (view === 'lesson') { openHome('slide-l'); return true; }
  close();
  return true;
}

export function active() {
  return !!(host && !host.hidden && view === 'lesson');
}

export function refresh() {
  if (!host || host.hidden || !course) return;
  if (view === 'home') { if (!query && scroller.scrollTop < 40) openHome(''); }
  else if (view === 'lesson' && lessonId) {
    paint(); const it = idMap.get(lessonId), s = readState();
    const tick = host.querySelector('.ln-tick');
    if (tick && it) {
      const on = lessonId in s.done;
      tick.setAttribute('aria-pressed', String(on));
      tick.lastElementChild.textContent = on ? 'Done, I got it' : 'Mark as done, I got it';
    }
    const backBtn = host.querySelector('.ln-back');
    if (backBtn && it) paintGo(backBtn, it, s);
  }
}

window.__learnBack = back;
window.__learnActive = active;
window.__learnRefresh = refresh;
window.__learn = {
  open, close, back, active, refresh, openLesson, openHome,
  ids: () => flat.map((x) => x.id),
  today: () => flat[todayIdx(readState())]?.id,
  state: () => readState(),
  shadow: () => ({ querySelector: (q) => shadow.querySelector(q) || host.querySelector(q), querySelectorAll: (q) => [...shadow.querySelectorAll(q), ...host.querySelectorAll(q)], getSelection: () => document.getSelection(), contains: (n) => shadow.contains(n) || host.contains(n) }),
  mountChartsNow: async () => {
    await loadCharts();
    if (io) { io.disconnect(); io = null; }
    host?.querySelectorAll('.ln-ch-ph').forEach(mountChart);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  },
};
