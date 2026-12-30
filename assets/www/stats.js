// Reading insights for "Your reading": computed once per open, calm single-accent SVGs,
// strict local calendar days (no +86400000 ms math), and honest "Counted since" gating.
import { splitTitleAuthor, workIndex } from './match.js';
const SVG_NS = 'http://www.w3.org/2000/svg';
export const MIN_HONEST = 60;

const MON_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const KIND_NAMES = [['book', 'Books'], ['article', 'Articles'], ['paper', 'Papers'], ['document', 'Documents']];

const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0, 0); };
const fmtKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0, 0);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1, 12, 0, 0, 0);
const monIdx = (d) => (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
const mondayOf = (d) => addDays(d, -monIdx(d));
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const dayDiff = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const fmtHour = (h) => h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`;
const fmtDay = (d, refY) => `${d.getDate()} ${MON_SHORT[d.getMonth()]}${d.getFullYear() !== refY ? ' ' + d.getFullYear() : ''}`;
const fmtDayLong = (d, refY) => `${DAY_SHORT[monIdx(d)]} ${fmtDay(d, refY)}`;
const fmtWeekRange = (mon, refY) => {
  const sun = addDays(mon, 6), y1 = mon.getFullYear(), y2 = sun.getFullYear();
  if (y1 !== y2) return `${mon.getDate()} ${MON_SHORT[mon.getMonth()]} ${y1}–${sun.getDate()} ${MON_SHORT[sun.getMonth()]} ${y2}`;
  const yr = y2 !== refY ? ' ' + y2 : '';
  if (mon.getMonth() === sun.getMonth()) return `${mon.getDate()}–${sun.getDate()} ${MON_FULL[sun.getMonth()]}${yr}`;
  return `${mon.getDate()} ${MON_SHORT[mon.getMonth()]}–${sun.getDate()} ${MON_SHORT[sun.getMonth()]}${yr}`;
};
const fmtWeekShort = (mon) => `${mon.getDate()} ${MON_SHORT[mon.getMonth()]}`;
const clip = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;

function sv(tag, attrs = {}, text) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}

export function computeStats(ctx, now = new Date()) {
  const { S, Cloud, pctOf, kindOf, categoryOf } = ctx;
  const todayDt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  const todayKey = fmtKey(todayDt), refY = todayDt.getFullYear();

  // Merge per-device reading days
  const sum = {};
  for (const m of Object.values(Cloud.days?.() || {})) {
    if (!m || typeof m !== 'object') continue;
    for (const [k, n] of Object.entries(m)) {
      const v = Number(n) || 0;
      if (v > 0 && DAY_RE.test(k)) sum[k] = (sum[k] || 0) + v;
    }
  }

  // Rolling 7-day total (matches legacy tile exactly)
  let last7 = 0;
  for (let i = 0; i < 7; i++) last7 += sum[fmtKey(addDays(todayDt, -i))] || 0;
  const today = sum[todayKey] || 0;

  // Single chronological pass over active days
  const keys = Object.keys(sum).filter((k) => sum[k] > 0).sort();
  let total = 0, bestDay = null, bestDayTies = 0, longest = 0, run = 0, prevDt = null;
  const dowSum = [0, 0, 0, 0, 0, 0, 0];
  const weeksMap = new Map(), monthsMap = new Map();
  let firstDt = null;

  for (let i = 0; i < keys.length; i++) {
    const k = keys[i], m = sum[k], dt = parseDay(k);
    if (!firstDt) firstDt = dt;
    total += m;
    dowSum[monIdx(dt)] += m;
    if (!bestDay || m > bestDay.m) { bestDay = { k, dt, m }; bestDayTies = 1; }
    else if (m === bestDay.m) { bestDay = { k, dt, m }; bestDayTies++; }

    const mon = mondayOf(dt), wk = fmtKey(mon);
    const wEnt = weeksMap.get(wk);
    if (wEnt) wEnt.m += m; else weeksMap.set(wk, { k: wk, mon, m });

    const mk = monthKey(dt);
    monthsMap.set(mk, (monthsMap.get(mk) || 0) + m);

    if (prevDt && dayDiff(prevDt, dt) === 1) run++;
    else run = 1;
    if (run > longest) longest = run;
    prevDt = dt;
  }

  // Current streak (matches app.js reading())
  let curStreak = 0, sd = todayDt;
  if (!sum[fmtKey(sd)]) sd = addDays(sd, -1);
  while (sum[fmtKey(sd)] > 0) { curStreak++; sd = addDays(sd, -1); }

  // Weekday counts since first reading day (O(1) calendar math, DST-safe)
  const dowCount = [0, 0, 0, 0, 0, 0, 0], dowAvg = [0, 0, 0, 0, 0, 0, 0];
  let bestDow = -1;
  if (firstDt && dayDiff(firstDt, todayDt) >= 0) {
    const spanDays = dayDiff(firstDt, todayDt) + 1;
    const full = Math.floor(spanDays / 7), rem = spanDays % 7, fw = monIdx(firstDt);
    for (let w = 0; w < 7; w++) {
      dowCount[w] = full + (((w - fw + 7) % 7) < rem ? 1 : 0);
      dowAvg[w] = dowCount[w] ? dowSum[w] / dowCount[w] : 0;
      if (dowAvg[w] > 0 && (bestDow < 0 || dowAvg[w] > dowAvg[bestDow])) bestDow = w;
    }
  } else {
    for (let w = 0; w < 7; w++) {
      dowAvg[w] = dowSum[w];
      if (dowAvg[w] > 0 && (bestDow < 0 || dowAvg[w] > dowAvg[bestDow])) bestDow = w;
    }
  }

  // Best week ever (deterministic tie-break: latest week wins, count ties honestly)
  let bestWeek = null, bestWeekTies = 0;
  for (const w of weeksMap.values()) {
    if (!bestWeek || w.m > bestWeek.m) { bestWeek = w; bestWeekTies = 1; }
    else if (w.m === bestWeek.m) { bestWeekTies++; if (w.k > bestWeek.k) bestWeek = w; }
  }

  // Last 12 Monday-start weeks
  const thisMon = mondayOf(todayDt), lastMon = addDays(thisMon, -7);
  const last12Weeks = [];
  for (let i = 11; i >= 0; i--) {
    const mon = addDays(thisMon, -i * 7), wk = fmtKey(mon);
    last12Weeks.push({ k: wk, mon, m: weeksMap.get(wk)?.m || 0 });
  }
  const thisWeek = weeksMap.get(fmtKey(thisMon))?.m || 0;
  const lastWeek = weeksMap.get(fmtKey(lastMon))?.m || 0;

  // Last 12 calendar months
  const thisMonthDt = new Date(todayDt.getFullYear(), todayDt.getMonth(), 1, 12);
  const last12Months = [];
  for (let i = 11; i >= 0; i--) {
    const md = addMonths(thisMonthDt, -i), mk = monthKey(md);
    last12Months.push({ k: mk, dt: md, m: monthsMap.get(mk) || 0 });
  }

  // Year calendar: 53 weeks ending on this week's Sunday (only up to today is active)
  const calStart = addDays(thisMon, -52 * 7);
  const calCells = [];
  let calMax = 0;
  for (let col = 0; col < 53; col++) {
    for (let row = 0; row < 7; row++) {
      const dt = addDays(calStart, col * 7 + row), k = fmtKey(dt);
      const future = dayDiff(todayDt, dt) > 0;
      const m = future ? 0 : (sum[k] || 0);
      if (m > calMax) calMax = m;
      calCells.push({ col, row, k, dt, m, future });
    }
  }

  // Hours (synced per device)
  const hourSum = new Array(24).fill(0);
  let hourTotal = 0;
  for (const a of Object.values(Cloud.hours?.() || {})) {
    if (!Array.isArray(a)) continue;
    for (let i = 0; i < 24; i++) {
      const v = Math.max(0, Number(a[i]) || 0);
      hourSum[i] += v; hourTotal += v;
    }
  }
  let bestHour = -1, bestHourTies = 0;
  for (let i = 0; i < 24; i++) {
    if (hourSum[i] > 0) {
      if (bestHour < 0 || hourSum[i] > hourSum[bestHour]) { bestHour = i; bestHourTies = 1; }
      else if (hourSum[i] === hourSum[bestHour]) bestHourTies++;
    }
  }
  const periods = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (let i = 0; i < 24; i++) {
    if (i >= 5 && i < 12) periods.morning += hourSum[i];
    else if (i >= 12 && i < 17) periods.afternoon += hourSum[i];
    else if (i >= 17 && i < 21) periods.evening += hourSum[i];
    else periods.night += hourSum[i];
  }

  // Sittings & pace (synced per device)
  let sessN = 0, sessM = 0;
  for (const x of Object.values(Cloud.sess?.() || {})) {
    if (!x || typeof x !== 'object') continue;
    sessN += Math.max(0, Number(x.n) || 0);
    sessM += Math.max(0, Number(x.m) || 0);
  }
  let since = Infinity; for (const x of Object.values(Cloud.sess?.() || {})) if (x?.s > 0) since = Math.min(since, x.s); // the day the first device began to count
  const sinceDt = since < Infinity ? new Date(since) : todayDt, sinceLabel = `${sinceDt.getDate()} ${MON_SHORT[sinceDt.getMonth()]} ${sinceDt.getFullYear()}`;
  let paceP = 0, paceM = 0;
  for (const x of Object.values(Cloud.pace?.() || {})) {
    if (!x || typeof x !== 'object') continue;
    paceP += Math.max(0, Number(x.p) || 0);
    paceM += Math.max(0, Number(x.m) || 0);
  }
  const avgSitting = sessN > 0 ? sessM / sessN : 0;
  const pagesPerHour = paceM > 0 ? (paceP / paceM) * 60 : 0;

  // Merge readLog across devices (preserve kind & shelf even without finish date)
  const log = {};
  for (const m of Object.values(Cloud.readLog?.() || {})) {
    if (!m || typeof m !== 'object') continue;
    for (const [id, x] of Object.entries(m)) {
      if (!x || typeof x !== 'object') continue;
      const o = log[id] ||= { m: 0 };
      o.m += x.m || 0;
      if (x.d && (!o.d || x.d > o.d)) { o.d = x.d; if (x.t) o.t = x.t; if (x.k) o.k = x.k; }
      else { if (x.t && !o.t) o.t = x.t; if (x.k && !o.k) o.k = x.k; }
      if (x.kind && !o.kind) o.kind = x.kind;
      if (x.shelf && !o.shelf) o.shelf = x.shelf;
    }
  }

  // Live books + removed entries
  const all = [], split = { book: { n: 0, m: 0 }, article: { n: 0, m: 0 }, paper: { n: 0, m: 0 }, document: { n: 0, m: 0 } };
  const topicsMap = new Map(), finByMonth = new Map(), finDates = [];
  let finNoDate = 0, currentBook = null, finKnownTotal = 0;

  for (const [id, b] of S.books) {
    const pct = pctOf(b), art = !!b.web, ent = log[id], m = ent?.m || 0, fin = !!(b.done || ent?.d);
    const kd = kindOf ? kindOf(b) : (art ? 'article' : 'book');
    all.push({ id, b, pct, art, m, fin, kd });
    const sp = split[kd] || split.book;
    sp.n++; sp.m += m;
    const tp = (categoryOf ? categoryOf(b) : '') || b.topic || '';
    if (tp && m > 0) topicsMap.set(tp, (topicsMap.get(tp) || 0) + m);
    if (kd === 'book' && fin) {
      if (ent?.d > 100000000000) { // real epoch ms, not placeholder 1
        const fd = new Date(ent.d), mk = monthKey(fd);
        finByMonth.set(mk, (finByMonth.get(mk) || 0) + 1);
        finKnownTotal++; finDates.push(+fd);
      } else finNoDate++;
    }
    if (!fin && pct > 0 && pct < 100) {
      const ord = b.opened || b.posAt || b.added || 0;
      if (!currentBook || ord > currentBook.ord) currentBook = { id, b, pct, m, ord };
    }
  }

  const past = [];
  for (const [id, x] of Object.entries(log)) {
    if (S.books.has(id)) continue;
    const kd = x.kind || (x.k === 'a' ? 'article' : 'book');
    if (x.d) past.push({ ...x, kd });
    if (x.k !== 'c' && x.k !== 'n' && (x.d || x.m > 0)) { // course and finance news are not books: each has its own line
      const sp = split[kd] || split.book;
      sp.n++; sp.m += x.m || 0;
    }
    if (x.shelf && x.m > 0) topicsMap.set(x.shelf, (topicsMap.get(x.shelf) || 0) + x.m);
    if (kd === 'book' && x.d) {
      if (x.d > 100000000000) {
        const fd = new Date(x.d), mk = monthKey(fd);
        finByMonth.set(mk, (finByMonth.get(mk) || 0) + 1);
        finKnownTotal++; finDates.push(+fd);
      } else finNoDate++;
    }
  }

  // Books marked Read in My books, read on paper or elsewhere. Once only: not when the library or its past has the same book finished
  const have = workIndex([...all.filter((x) => x.fin).map((x) => x.b.title), ...past.map((x) => x.t)].filter(Boolean).map(splitTitleAuthor)); let extRead = 0;
  for (const w of Object.values(Cloud.wish?.() || {})) {
    if (w?.st !== 'read' || !w.title) continue;
    if (w.kind === 'paper') { split.paper.n++; continue; }
    if (have.has(w)) continue;
    extRead++; split.book.n++;
    if (DAY_RE.test(w.fin || '')) { const fd = parseDay(w.fin), mk = monthKey(fd); finByMonth.set(mk, (finByMonth.get(mk) || 0) + 1); finKnownTotal++; finDates.push(+fd); } else finNoDate++;
  }

  // The finance course & finance news: their minutes are already in the totals; here their counts by week and month
  if (topicsMap.has('Course')) { topicsMap.set('Finance course', topicsMap.get('Course')); topicsMap.delete('Course'); }
  const ticks = Object.values(S.marks?.get('cfg-learn')?.done || {}).map((v) => Date.parse(v + 'Z') || 0), monday = new Date(todayDt); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - monIdx(monday));
  const monthStart = +new Date(todayDt.getFullYear(), todayDt.getMonth(), 1);
  const course = { n: ticks.length, all: 280, week: ticks.filter((t) => t >= +monday).length, month: ticks.filter((t) => t >= monthStart).length, m: log.course?.m || 0 };
  const quiz = Object.values(S.marks?.get('cfg-quiz')?.items || {}).filter((r) => r && !r.x && r.total > 0); // one entry per module
  course.quiz = { n: quiz.length, full: quiz.filter((r) => r.score >= r.total).length, score: quiz.reduce((n, r) => n + r.score, 0), total: quiz.reduce((n, r) => n + r.total, 0) };
  let newsLog = {}; try { newsLog = JSON.parse(localStorage.getItem('ns-news-log') || '{}') || {}; } catch { newsLog = {}; }
  for (const [id, x] of Object.entries(S.marks?.get('cfg-newsread')?.items || {})) if (x?.r) newsLog[id] ||= x.at; else delete newsLog[id]; // read on any device counts once; marked unread does not
  const newsRead = Object.values(newsLog).map(Number).filter((t) => t > 0);
  const news = { n: newsRead.length, week: newsRead.filter((t) => t >= +monday).length, month: newsRead.filter((t) => t >= monthStart).length, m: log.news?.m || 0 };
  const topics = [...topicsMap.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([name, m]) => ({ name, m }));
  const finishedMonths = last12Months.map(({ k, dt }) => ({ k, dt, n: finByMonth.get(k) || 0 }));

  // Present book honest remaining-time estimate
  let leftEst = null;
  if (currentBook) {
    const { b, m } = currentBook;
    if (m >= 5 && (b.pct || 0) >= 0.05) leftEst = m * (1 - b.pct) / b.pct;
    else if (paceM >= MIN_HONEST && paceP > 0 && b.pages) {
      const rest = Math.max(1, Math.round((1 - (b.pct || 0)) * b.pages));
      leftEst = rest / (paceP / paceM);
    }
  }

  // Finished, all, started: each kind on its own, so "books" here are the same books the goal counts
  const count = (k) => {
    const l = all.filter((x) => x.kd === k), gone = past.filter((x) => x.kd === k).length + (k === 'book' ? extRead : 0);
    return [l.filter((x) => x.fin).length + gone, l.length + gone, l.filter((x) => !x.fin && x.pct > 0).length];
  };

  return {
    refY, todayKey, todayDt, today, last7, total, activeDays: keys.length,
    avgDay: keys.length ? total / keys.length : 0, firstDt,
    bestDay, bestDayTies, longest, curStreak,
    dowSum, dowCount, dowAvg, bestDow,
    bestWeek, bestWeekTies, last12Weeks, thisWeek, lastWeek,
    last12Months, calCells, calMax,
    hourSum, hourTotal, bestHour, bestHourTies, periods,
    sessN, sessM, avgSitting, paceP, paceM, pagesPerHour,
    all, past, counts: KIND_NAMES.map(([k]) => count(k)), // books, articles, papers, documents
    split, topics, course, news, finishedMonths, finKnownTotal, finNoDate, finDates,
    currentBook, leftEst, sinceLabel,
  };
}

function barChart({ items, height = 108, padB = 22, padT = 8, aria, hint, onFmt, peak = -1, labels = [], h }) {
  const W = 320, plotH = height - padT - padB, n = items.length;
  const max = items.reduce((a, x) => Math.max(a, x.v), 0) || 1;
  const step = W / n, gap = n > 16 ? 2 : 6, bw = Math.max(3, step - gap);
  const svg = sv('svg', { viewBox: `0 0 ${W} ${height}`, class: 'st-svg', role: 'img', 'aria-label': aria });
  svg.append(sv('line', { x1: 0, y1: padT + plotH, x2: W, y2: padT + plotH, class: 'st-ax' }));

  const bars = [], note = h('p', { class: 'st-note dim', 'aria-live': 'polite' }, hint);
  items.forEach((it, i) => {
    const x = i * step + gap / 2;
    const bh = it.v > 0 ? Math.max(2.5, (it.v / max) * plotH) : 0;
    const y = padT + plotH - bh;
    const isPeak = i === peak && it.v > 0;
    const b = sv('rect', { x: x.toFixed(1), y: y.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1), rx: n > 16 ? 1.5 : 3, class: 'st-b' + (isPeak ? ' pk' : '') });
    if (it.v > 0) b.style.animationDelay = `${Math.min(i * 12, 160)}ms`;
    const hit = sv('rect', { x: (i * step).toFixed(1), y: 0, width: step.toFixed(1), height: padT + plotH, fill: 'transparent', class: 'st-hit', 'data-i': i });
    svg.append(b, hit);
    bars.push(b);
  });

  for (const lb of labels) {
    svg.append(sv('text', { x: lb.x.toFixed(1), y: height - 5, 'font-size': 11, 'text-anchor': lb.anchor || 'middle', class: 'st-tx' }, lb.t));
  }

  let sel = -1;
  svg.addEventListener('click', (e) => {
    const hit = e.target.closest?.('[data-i]');
    const i = hit ? +hit.getAttribute('data-i') : Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - svg.getBoundingClientRect().left) / (svg.getBoundingClientRect().width || 1)) * n)));
    if (sel >= 0) bars[sel]?.classList.remove('on');
    sel = i;
    bars[i]?.classList.add('on');
    note.textContent = onFmt(items[i], i);
  });

  return [svg, note];
}

function topicChart(topics, span, h) {
  const W = 320, rowH = 26, padT = 2, height = padT + topics.length * rowH;
  const barX = 92, barW = 148; // leaves 80px on right for e.g. "168 h 16 min" without overlap
  const max = topics[0]?.m || 1;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${height}`, class: 'st-svg', role: 'img', 'aria-label': `Top topics you read most: ${topics.map((t) => `${t.name} ${span(t.m)}`).join(', ')}.` });
  const bars = [], note = h('p', { class: 'st-note dim', 'aria-live': 'polite' }, 'Tap a topic for exact time.');
  topics.forEach((t, i) => {
    const y = padT + i * rowH, bw = Math.max(4, (t.m / max) * barW);
    svg.append(sv('text', { x: 0, y: y + 16, 'font-size': 11, class: 'st-tx' }, clip(t.name, 14)));
    svg.append(sv('rect', { x: barX, y: y + 6, width: barW, height: 12, rx: 3, class: 'st-tr' }));
    const b = sv('rect', { x: barX, y: y + 6, width: bw.toFixed(1), height: 12, rx: 3, class: 'st-h' + (i === 0 ? ' pk' : '') });
    b.style.animationDelay = `${i * 25}ms`;
    svg.append(b, sv('text', { x: W, y: y + 16, 'font-size': 11, 'text-anchor': 'end', class: 'st-tx' }, span(t.m)));
    svg.append(sv('rect', { x: 0, y, width: W, height: rowH, fill: 'transparent', class: 'st-hit', 'data-i': i }));
    bars.push(b);
  });
  let sel = -1;
  svg.addEventListener('click', (e) => {
    const hit = e.target.closest?.('[data-i]');
    const i = hit ? +hit.getAttribute('data-i') : Math.max(0, Math.min(topics.length - 1, Math.floor(((e.clientY - svg.getBoundingClientRect().top) / (svg.getBoundingClientRect().height || 1)) * topics.length)));
    if (sel >= 0) bars[sel]?.classList.remove('on');
    sel = i; bars[i]?.classList.add('on');
    note.textContent = `${topics[i].name}: ${span(topics[i].m)}`;
  });
  return [svg, note];
}

function yearCalendar(d, span, h) {
  const W = 318, stepX = 6, stepY = 7.4, sq = 4.9, height = Math.ceil(7 * stepY);
  const cells = d.calCells, max = d.calMax;
  const level = (m) => {
    if (!m || !max) return 0;
    const r = m / max;
    return r < 0.25 ? 1 : r < 0.5 ? 2 : r < 0.75 ? 3 : 4;
  };
  const svg = sv('svg', { viewBox: `0 0 ${W} ${height}`, class: 'st-svg st-cal', role: 'img', 'aria-label': `Year calendar showing ${d.activeDays} reading ${d.activeDays === 1 ? 'day' : 'days'} and ${span(d.total)} in all. Darker squares mean more reading.` });

  // HTML month row keeps labels crisp at 11px on both 390px and 800x1340
  const mRow = h('div', { class: 'st-months dim', 'aria-hidden': 'true' });
  let lastMon = -1, lastCol = -10, mIdx = 0;
  for (let col = 0; col < 53; col++) {
    const dt = cells[col * 7].dt, mn = dt.getMonth();
    if (mn !== lastMon && col - lastCol >= 3 && col <= 49) {
      const sp = h('span', { class: mIdx++ % 2 ? 'alt' : '' }, MON_SHORT[mn]);
      sp.style.left = ((col * stepX) / W * 100).toFixed(1) + '%';
      mRow.append(sp);
      lastMon = mn; lastCol = col;
    }
  }

  const rects = [];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], lv = c.future ? -1 : level(c.m);
    const r = sv('rect', {
      x: (c.col * stepX + 0.5).toFixed(1), y: (c.row * stepY + 1).toFixed(1),
      width: sq, height: sq, rx: 1.2,
      class: lv < 0 ? 'st-c0 fut' : 'st-c' + lv, 'data-i': i,
    });
    svg.append(r); rects.push(r);
  }

  const note = h('p', { class: 'st-note dim', 'aria-live': 'polite' }, 'Tap a square to see that day and minutes.');
  let sel = -1;
  svg.addEventListener('click', (e) => {
    const hit = e.target.closest?.('[data-i]');
    let i = hit ? +hit.getAttribute('data-i') : -1;
    if (i < 0) {
      const box = svg.getBoundingClientRect();
      const sx = ((e.clientX - box.left) / (box.width || 1)) * W;
      const sy = ((e.clientY - box.top) / (box.height || 1)) * height;
      const col = Math.max(0, Math.min(52, Math.floor(sx / stepX)));
      const row = Math.max(0, Math.min(6, Math.floor(sy / stepY)));
      i = col * 7 + row;
    }
    const c = cells[i]; if (!c) return;
    if (sel >= 0) rects[sel]?.classList.remove('on');
    sel = i; rects[i]?.classList.add('on');
    note.textContent = c.future ? `${fmtDayLong(c.dt, d.refY)}: ahead` : `${fmtDayLong(c.dt, d.refY)}: ${c.m ? span(c.m) : 'no reading'}`;
  });

  const legend = h('span', { class: 'st-leg dim', 'aria-hidden': 'true' }, 'Less', h('i', { class: 'l0' }), h('i', { class: 'l1' }), h('i', { class: 'l2' }), h('i', { class: 'l3' }), h('i', { class: 'l4' }), 'More');
  return { mRow, svg, note, legend };
}

const card = (h, cls, title, sub, ...kids) => h('div', { class: 'st-card' + (cls ? ' ' + cls : '') },
  h('div', { class: 'st-ch' }, h('b', {}, title), sub ? (typeof sub === 'string' ? h('span', { class: 'dim st-sub' }, sub) : sub) : null),
  ...kids.filter(Boolean));

// The numbers in words, for Gemini: counted here, since an AI is not to be trusted with sums. No file names, no notes.
// "1 book and 1 paper", without the articles; three kinds would not fit on a phone: "1 book and 2 others". Empty when nothing is finished
function finishedText({ counts: [b, , p, o] }) {
  const l = [[b[0], 'book'], [p[0], 'paper'], [o[0], 'document']].filter(([n]) => n), say = ([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return (l.length > 2 ? [l[0], [p[0] + o[0], 'other']] : l).map(say).join(' and ');
}
export function numbersText(d, span) {
  const top = d.all.filter((x) => x.m > 0).sort((a, b) => b.m - a.m).slice(0, 8), l = [
    `Today is ${DAY_FULL[monIdx(d.todayDt)]}, ${fmtDay(d.todayDt, 0)}. In all ${span(d.total)} on ${d.activeDays} days, since ${d.firstDt ? fmtDay(d.firstDt, 0) : 'today'}.`,
    `This week (from Monday, not over yet) ${span(d.thisWeek)}, last week ${span(d.lastWeek)}. Days in a row now: ${d.curStreak}, longest: ${d.longest}. On a reading day ${span(d.avgDay)} on average.`,
    d.bestWeek ? `Best week: ${fmtWeekRange(d.bestWeek.mon, 0)}, ${span(d.bestWeek.m)}. Best day: ${fmtDayLong(d.bestDay.dt, 0)}, ${span(d.bestDay.m)}.` : '',
    d.total ? 'Average per weekday: ' + DAY_FULL.map((n, i) => `${n} ${span(d.dowAvg[i])}`).join(', ') + '.' : '',
    d.hourTotal >= MIN_HONEST ? `Minutes by hour of the day since ${d.sinceLabel}: ` + d.hourSum.map((m, i) => m ? `${fmtHour(i)} ${m}` : '').filter(Boolean).join(', ') + '.' : 'Hours of the day: not enough counted yet.',
    d.sessM >= MIN_HONEST && d.sessN ? `Average sitting ${span(d.avgSitting)}.` : '', d.paceM >= MIN_HONEST && d.paceP ? `About ${Math.round(d.pagesPerHour)} pages an hour.` : '',
    d.topics.length ? 'Topics: ' + d.topics.map((t) => `${t.name} ${span(t.m)}`).join(', ') + '.' : '', `Finished: ${finishedText(d) || '0 books'}, ${d.counts[1][0]} articles. Started, not finished: ${d.counts[0][2]} books.`,
    d.course.n || d.course.m ? `Finance course: ${d.course.n} of ${d.course.all} lessons finished, ${d.course.week} this week, ${span(d.course.m)} in all.` : '',
    d.news.n || d.news.m ? `Finance news: ${d.news.n} stories read, ${d.news.week} this week, ${span(d.news.m)} in all.` : '',
    top.length ? 'Most read: ' + top.map((x) => `"${clip(x.b.title || '', 80)}" ${span(x.m)}, ${x.pct}% done`).join('; ') + '.' : ''];
  return clip(l.filter(Boolean).join('\n'), 5000);
}
// Reading goal: how many books to finish in a week (from Monday), a month and a year. Kept in cfg-goal and shared with the other devices.
const GOALS = [['week', 'This week', 'A week', 50], ['month', 'This month', 'A month', 100], ['year', 'This year', 'A year', 500]];
export function goalState(goal, finDates, now) {
  const y = now.getFullYear(), m = now.getMonth(), t = now.getDate(), mon = t - monIdx(now);
  const span = { week: [new Date(y, m, mon), new Date(y, m, mon + 7)], month: [new Date(y, m, 1), new Date(y, m + 1, 1)], year: [new Date(y, 0, 1), new Date(y + 1, 0, 1)] };
  return GOALS.map(([k, label]) => { const n = Math.floor(Number(goal?.[k]) || 0), [a, b] = span[k]; return { k, label, n, done: finDates.filter((x) => x >= +a && x < +b).length, days: Math.round((+b - +new Date(y, m, t)) / 864e5) }; }).filter((g) => g.n > 0);
}
function goalCard({ h, S }, d) {
  const box = h('div', { class: 'st-goal', role: 'group', 'aria-label': 'Reading goal' }), books = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;
  const saved = () => S.marks.get('cfg-goal') || {};
  let wide = false;
  const show = () => {
    const l = goalState(saved(), d.finDates, new Date());
    if (!l.length) return box.replaceChildren(h('button', { class: 'st-link', onclick: edit }, 'Set a reading goal'));
    box.replaceChildren(h('button', { class: 'st-gl', 'aria-expanded': String(wide), onclick: () => { wide = !wide; show(); box.querySelector('.st-gl').focus({ preventScroll: true }); } }, ...l.map((g) => {
      const bar = h('i'), left = g.n - g.done, every = g.days / left; bar.style.width = Math.min(100, Math.round(g.done / g.n * 100)) + '%';
      const note = left <= 0 ? (left < 0 ? `Goal reached, and ${books(-left)} more` : 'Goal reached') : `${books(left)} to go, ${g.days === 1 ? 'last day' : g.days + ' days left'}` + (left > 1 && every >= 2 ? `: about one every ${Math.floor(every)} days` : '');
      return h('span', { class: 'st-sp' }, h('span', { class: 'row' }, h('span', { class: 'grow' }, g.label), h('span', { class: 'dim' }, `${g.done} of ${books(g.n)}`)), h('span', { class: 'bar' }, bar), wide ? h('small', { class: 'dim' }, note) : null);
    })), ...(wide ? [h('p', { class: 'dim', style: 'font-size:13px;margin:8px 0' }, 'Books count on the day you finish them. Articles and papers do not count.'), h('button', { class: 'chip', onclick: edit }, 'Change')] : []));
  };
  const edit = () => {
    const g = Object.fromEntries(GOALS.map(([k]) => [k, Math.floor(Number(saved()[k]) || 0)]));
    box.replaceChildren(h('b', {}, 'Books to finish'), ...GOALS.map(([k, , label, max]) => {
      const out = h('input', { type: 'number', inputMode: 'numeric', min: '0', max: String(max), placeholder: '0', 'aria-label': `${label}, number of books`, style: 'width:72px;text-align:center', oninput: () => { g[k] = Math.max(0, Math.min(max, Math.floor(Number(out.value)) || 0)); }, onfocus: () => out.select() }), step = (n) => { g[k] = Math.max(0, Math.min(max, g[k] + n)); out.value = g[k] || ''; }; step(0);
      return h('div', { class: 'row', style: 'gap:6px;margin:6px 0' }, h('span', { class: 'grow' }, label), h('button', { class: 'chip st-step', 'aria-label': `${label}: fewer`, onclick: () => step(-1) }, '\u2212'), out, h('button', { class: 'chip st-step', 'aria-label': `${label}: more`, onclick: () => step(1) }, '+'));
    }), h('div', { class: 'row', style: 'gap:10px;margin-top:10px' }, h('button', { class: 'btn q grow', onclick: show }, 'Cancel'), h('button', { class: 'btn grow', onclick: async (e) => { e.currentTarget.disabled = true; await S.save('marks', 'cfg-goal', { t: 'cfg', book: '-', ...g }); show(); } }, 'Save')));
  };
  show(); return box;
}
// "What does it say about me?": asked only on a tap, kept for the day, the same numbers are never sent twice
let said = null;
function geminiCard(ctx, d) {
  const { h, S, span, closeSheet, connectSheet, onClose } = ctx, box = h('div', { class: 'ai-ans', role: 'status' }), note = h('p', { class: 'ai-disc', hidden: true }, 'Written by Gemini from the numbers on this page. It can be wrong.'), text = numbersText(d, span);
  const btn = h('button', { class: 'btn q', style: 'width:100%' }, 'What does my reading say about me?'), info = h('p', { class: 'dim', style: 'font-size:13px;margin:8px 0 0' }, 'Sends these numbers and the names of your most read books to Google\u2019s Gemini.');
  const show = (A, t) => { const v = A.createStreamView(box); v.push(t); v.finish(); btn.hidden = info.hidden = true; note.hidden = false; };
  btn.onclick = async () => {
    if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Thinking\u2026'; const ac = new AbortController(); onClose?.(() => ac.abort()); let A, v;
    try {
      A = await import('./ai.js'); const had = await A.getCached(S, 'stats', '', d.todayKey, text); if (had) { said = { text, t: had.text, A }; return show(A, had.text); }
      const r = await A.streamExplain({ mode: 'stats', text }, { signal: ac.signal, onDelta: (t) => { if (!v) { box.replaceChildren(); v = A.createStreamView(box); } v.push(t); } });
      v?.finish(); if (!r.text.trim()) throw { code: 'busy' }; btn.hidden = info.hidden = true; note.hidden = false; said = { text, t: r.text, A }; A.putCached(S, 'stats', '', d.todayKey, text, r.text, r.left);
    } catch (e) {
      if (ac.signal.aborted) return; v?.finish(); btn.disabled = false; btn.textContent = 'Try again';
      info.textContent = { offline: 'No internet right now.', limit: 'Today\u2019s free questions to Gemini are used up. They come back tomorrow.', auth: 'Connect Google Drive once, so Gemini knows it is you.', play: 'Gemini needs Google Play services on this device.', unavailable: 'Gemini answers only in the Android app.' }[e?.code] || 'Gemini is busy. Try again in a minute.';
      if (e?.code === 'auth') { btn.textContent = 'Connect Drive'; btn.onclick = () => { closeSheet(); connectSheet(); }; }
    }
  };
  if (said?.text === text) show(said.A, said.t);
  return h('div', { class: 'st-ai' }, box, note, btn, info);
}

function weekDiffText(cur, prev, span) {
  if (!prev) return cur ? 'none last week' : 'no reading yet';
  const diff = cur - prev;
  if (Math.abs(diff) < 1) return `same as last week (${span(prev)})`;
  return `${diff > 0 ? '+' : '−'}${span(Math.abs(diff))} vs last week`;
}

export function renderStats(ctx, cached = null) {
  const { h, sheet, closeSheet, openBook, span, deviceRows, connected } = ctx;
  const d = cached || computeStats(ctx), c = d.counts, days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const grid = (...k) => h('div', { class: 'st-grid' }, ...k);
  const habitRow = (lbl, val, note) => h('div', { class: 'st-row' }, h('div', {}, h('span', {}, lbl), note ? h('small', { class: 'dim' }, note) : null), h('b', {}, val));

  // ---- What each line opens; its charts are only made then ----
  const when = () => {
    let hoursKids;
    if (d.hourTotal < MIN_HONEST) {
      hoursKids = [h('p', { class: 'dim st-empty' }, `Read for an hour to see the times you usually read${d.hourTotal > 0 ? ` (${Math.round(d.hourTotal)} min so far)` : ''}.`)];
    } else {
      const items = d.hourSum.map((v, i) => ({ v, h: i }));
      const labels = [{ x: 10, t: '12a', anchor: 'start' }, { x: 86, t: '6a' }, { x: 166, t: '12p' }, { x: 246, t: '6p' }, { x: 314, t: '11p', anchor: 'end' }];
      const pct = (v) => `${Math.round((v / d.hourTotal) * 100)}%`;
      const [svg, note] = barChart({
        items, peak: d.bestHour, labels, h,
        aria: `Reading by hour of day. Most at ${fmtHour(d.bestHour)} with ${span(d.hourSum[d.bestHour])}.`,
        hint: `Peak hour: ${fmtHour(d.bestHour)} (${span(d.hourSum[d.bestHour])}). Tap a bar.`,
        onFmt: (it) => `${fmtHour(it.h)}: ${it.v ? span(it.v) : 'no reading'}`,
      });
      hoursKids = [svg, note, h('p', { class: 'st-periods dim' }, `Morning ${pct(d.periods.morning)} · Afternoon ${pct(d.periods.afternoon)} · Evening ${pct(d.periods.evening)} · Night ${pct(d.periods.night)}`)];
    }
    const hoursCard = card(h, '', 'Hours of the day', `Counted since ${d.sinceLabel}`, ...hoursKids);

    // Card: Day of the week (averages, not totals!)
    let dowKids;
    if (!d.total) {
      dowKids = [h('p', { class: 'dim st-empty' }, 'Read on a few days to see your weekly pattern.')];
    } else {
      const step = 320 / 7;
      const items = DAY_SHORT.map((name, i) => ({ v: d.dowAvg[i], name, full: DAY_FULL[i], sum: d.dowSum[i], n: d.dowCount[i] }));
      const labels = DAY_SHORT.map((t, i) => ({ x: i * step + step / 2, t }));
      const [svg, note] = barChart({
        items, peak: d.bestDow, labels, h,
        aria: `Average reading per day of the week since ${fmtDay(d.firstDt, d.refY)}. Highest on ${DAY_FULL[d.bestDow]}s, ${span(d.dowAvg[d.bestDow])} on average.`,
        hint: `Average per day since ${fmtDay(d.firstDt, d.refY)}. Tap a bar.`,
        onFmt: (it) => `${it.full}s: ${span(it.v)} avg (${span(it.sum)} across ${it.n})`,
      });
      dowKids = [svg, note];
    }
    const dowCard = card(h, '', 'Day of the week', 'Average per day', ...dowKids);
    return [grid(hoursCard, dowCard)];
  };

  const weeks = () => {
    let weekKids;
    if (!d.total) {
      weekKids = [h('p', { class: 'dim st-empty' }, 'Your last 12 weeks will appear once you start reading.')];
    } else {
      const step = 320 / 12, peak12 = d.last12Weeks.reduce((b, w, i, a) => w.m > (b < 0 ? 0 : a[b].m) ? i : b, -1);
      const items = d.last12Weeks.map((w) => ({ v: w.m, mon: w.mon }));
      const labels = [
        { x: step / 2 + 2, t: fmtWeekShort(d.last12Weeks[0].mon), anchor: 'start' },
        { x: 6 * step + step / 2, t: fmtWeekShort(d.last12Weeks[6].mon) },
        { x: 12 * step - 2, t: 'Now', anchor: 'end' },
      ];
      const [svg, note] = barChart({
        items, peak: peak12, labels, h,
        aria: `Weekly reading for the last 12 weeks. Best week ever was ${fmtWeekRange(d.bestWeek.mon, d.refY)}, ${span(d.bestWeek.m)}.`,
        hint: `Tap a bar.`,
        onFmt: (it) => `${fmtWeekRange(it.mon, d.refY)}: ${it.v ? span(it.v) : 'no reading'}`,
      });
      weekKids = [svg, note];
    }
    const bestWkSub = d.bestWeek ? `Best: ${fmtWeekRange(d.bestWeek.mon, d.refY)}, ${span(d.bestWeek.m)}${d.bestWeekTies > 1 ? ` (tied)` : ''}` : '';
    const weekCard = card(h, '', 'Week by week', bestWkSub, ...weekKids);

    // Card: Month by month (last 12 months) — paired beside Week by week for a balanced 2-col layout
    let monKids;
    if (!d.total) monKids = [h('p', { class: 'dim st-empty' }, 'Your monthly totals will appear here.')];
    else {
      const step = 320 / 12, peakM = d.last12Months.reduce((b, x, i, a) => x.m > (b < 0 ? 0 : a[b].m) ? i : b, -1);
      const labels = [0, 3, 6, 9, 11].map((i) => ({ x: i === 0 ? 4 : i === 11 ? 316 : i * step + step / 2, t: MON_SHORT[d.last12Months[i].dt.getMonth()], anchor: i === 0 ? 'start' : i === 11 ? 'end' : 'middle' }));
      const [svg, note] = barChart({
        items: d.last12Months.map((x) => ({ v: x.m, dt: x.dt })), peak: peakM, labels, h,
        aria: 'Reading minutes for each of the last 12 months.',
        hint: 'Tap a bar.',
        onFmt: (it) => `${MON_FULL[it.dt.getMonth()]} ${it.dt.getFullYear()}: ${it.v ? span(it.v) : 'no reading'}`,
      });
      monKids = [svg, note];
    }
    const monthCard = card(h, '', 'Month by month', 'Last 12 months', ...monKids);

    // Card: Year calendar (single SVG, HTML month labels stay crisp at 11px at every width)
    const cal = yearCalendar(d, span, h);
    const calCard = card(h, 'st-wide', 'Year calendar', cal.legend, cal.mRow, cal.svg, cal.note);
    const facts = d.total ? h('div', { class: 'st-facts' },
      habitRow('Best day', span(d.bestDay.m), `${fmtDay(d.bestDay.dt, d.refY)}${d.bestDayTies > 1 ? ` (+${d.bestDayTies - 1} tied)` : ''}`),
      habitRow('Longest run', days(d.longest), d.curStreak ? `Now: ${days(d.curStreak)}` : 'Not active today'),
      habitRow('Daily average', span(d.avgDay), 'per reading day')) : null;
    return [facts, grid(weekCard, monthCard, calCard)];
  };

  const what = () => {
    // Topics you read most (top 6)
    const topicKids = d.topics.length ? topicChart(d.topics, span, h) : [h('p', { class: 'dim st-empty' }, 'Read sorted books to see your top topics.')];

    // Habits: average sitting, pages/hour, present book left
    const sitVal = d.sessM >= MIN_HONEST && d.sessN > 0 ? span(d.avgSitting) : '—';
    const sitNote = d.sessM >= MIN_HONEST ? `${d.sessN} ${d.sessN === 1 ? 'sitting' : 'sittings'} · Counted since ${d.sinceLabel}` : `Counted since ${d.sinceLabel} · Read for an hour (${Math.round(d.sessM)} min so far)`;
    const paceVal = d.paceM >= MIN_HONEST && d.paceP > 0 ? `${Math.round(d.pagesPerHour)}/h` : '—';
    const paceNote = d.paceM >= MIN_HONEST && d.paceP > 0 ? `${d.paceP} pages timed · Counted since ${d.sinceLabel}` : `Counted since ${d.sinceLabel} · Timed reading: ${Math.round(d.paceM)} min of 60`;
    const curTitle = d.currentBook ? clip(d.currentBook.b.title || 'Current book', 34) : 'No book started';
    const curVal = d.currentBook ? (d.leftEst != null && d.leftEst >= 1 ? span(d.leftEst) : '—') : '—';
    const curNote = d.currentBook ? (d.leftEst != null && d.leftEst >= 1 ? `${d.currentBook.pct}% done · about ${span(d.leftEst)} left` : 'Read a little more to estimate the time left.') : 'Open a book to track time remaining.';
    const habitsCard = card(h, '', 'Reading habits', '',
      habitRow('Average sitting', sitVal, sitNote),
      habitRow('Pages per hour', paceVal, paceNote),
      habitRow(`Present book: ${curTitle}`, curVal, curNote),
    );

    // Split: books / articles / papers (plus documents and the finance course if present); the minutes add up to the total
    const splitItems = KIND_NAMES.filter(([k]) => k !== 'document' || d.split.document.n > 0);
    const parts = splitItems.map(([k, lbl]) => [lbl, String(d.split[k].n), d.split[k].m]);
    if (d.course.m > 0) parts.push(['Finance course', d.course.n ? `${d.course.n} ${d.course.n === 1 ? 'lesson' : 'lessons'}` : '', d.course.m]);
    if (d.news.m > 0) parts.push(['Finance news', d.news.n ? `${d.news.n} ${d.news.n === 1 ? 'story' : 'stories'}` : '', d.news.m]);
    const totalM = parts.reduce((a, x) => a + x[2], 0) || 1;
    const splitCard = card(h, '', 'What you read', 'By time, removed books too',
      ...parts.map(([lbl, n, m]) => {
        const bar = h('i', { class: 'anim' }); bar.style.width = Math.round((m / totalM) * 100) + '%';
        return h('div', { class: 'st-sp' }, h('div', { class: 'row' }, h('span', { class: 'grow' }, lbl), h('small', { class: 'dim' }, [n, span(m)].filter(Boolean).join(' · '))), h('div', { class: 'bar' }, bar));
      }));

    // Books finished per month (known dates only!)
    let finKids;
    if (!d.finKnownTotal) {
      finKids = [h('p', { class: 'dim st-empty' }, d.finNoDate ? `No finish dates recorded yet (${d.finNoDate} finished earlier without a date).` : 'No finish dates recorded yet. Books you finish will appear here.')];
    } else {
      const step = 320 / 12, peakF = d.finishedMonths.reduce((b, x, i, a) => x.n > (b < 0 ? 0 : a[b].n) ? i : b, -1);
      const labels = [0, 3, 6, 9, 11].map((i) => ({ x: i === 0 ? 4 : i === 11 ? 316 : i * step + step / 2, t: MON_SHORT[d.finishedMonths[i].dt.getMonth()], anchor: i === 0 ? 'start' : i === 11 ? 'end' : 'middle' }));
      const [svg, note] = barChart({
        items: d.finishedMonths.map((x) => ({ v: x.n, dt: x.dt })), peak: peakF, labels, h,
        aria: `Books finished per month over the last 12 months. ${d.finKnownTotal} with known finish dates.`,
        hint: d.finNoDate ? `${d.finNoDate} older finished without a date. Tap a month for details.` : 'Tap a month to see how many finished.',
        onFmt: (it) => `${MON_FULL[it.dt.getMonth()]} ${it.dt.getFullYear()}: ${it.v} ${it.v === 1 ? 'book' : 'books'} finished`,
      });
      finKids = [svg, note];
    }
    return [grid(card(h, '', 'Topics you read most', 'Top 6 by time', ...topicKids), card(h, '', 'Books finished per month', 'Known dates only', ...finKids), habitsCard, splitCard)];
  };

  let only = '', showAll = false;
  const tile = (n, l, s) => h('div', {}, h('b', {}, n), h('span', {}, l), h('small', { class: 'dim' }, s));
  const row = ({ id, b, pct, art, m }) => {
    const bar = h('i', { class: 'anim' }); bar.style.width = pct + '%';
    const rest = b.done ? 0 : Math.max(1, Math.round((1 - (b.pct || 0)) * (b.pages || 1)));
    const left = !pct || b.done ? 0 : m >= 5 && b.pct >= .05 ? m * (1 - b.pct) / b.pct : art ? rest * 1.4 : 0;
    return h('button', { class: 'it', onclick: () => { closeSheet(); openBook(id); } },
      b.title, h('div', { class: 'bar' }, bar),
      h('small', {}, [`${pct}% read, ${100 - pct}% left`, rest ? `${rest} of ${b.pages} ${b.pages === 1 ? 'page' : 'pages'} left` : `${b.pages} ${b.pages === 1 ? 'page' : 'pages'}`, left >= 1 ? `about ${span(left)} to go` : '', m ? `read for ${span(m)}` : '', art ? b.site : ''].filter(Boolean).join(' · ')));
  };
  const everything = () => {
    const again = (o, a) => { only = o; showAll = a; const box = document.querySelector('#sheet'), top = box?.scrollTop || 0; put('all'); if (box) box.scrollTop = top; };
    const l = d.all.filter((x) => !only || x.kd === only).sort((x, y) => (y.b.opened || y.b.added) - (x.b.opened || x.b.added)), lim = showAll ? 9999 : 40;
    const part = (name, k) => k.length ? [
      h('div', { class: 'lab' }, `${name} (${k.length})`),
      h('div', { class: 'cols' }, ...k.slice(0, lim).map(row)),
      k.length > lim ? h('button', { class: 'chip', style: 'margin-top:10px', onclick: () => again(only, true) }, `Show all ${k.length}`) : null,
    ] : [];
    const old = d.past.filter((x) => !only || x.kd === only), { others, stateOf } = deviceRows(false);
    return [
      h('div', { class: 'tiles' },
        tile(c[0][0], c[0][0] === 1 ? 'book finished' : 'books finished', `of ${c[0][1]}, ${c[0][2]} started`),
        tile(c[1][0], c[1][0] === 1 ? 'article finished' : 'articles finished', `of ${c[1][1]}, ${c[1][2]} started`),
        tile(span(d.today), 'today', d.curStreak > 1 ? `${d.curStreak} days in a row` : `${span(d.last7)} in 7 days`),
        tile(span(d.total), 'in all', d.curStreak > 1 ? `${span(d.last7)} in 7 days` : 'since you started')),
      h('div', { class: 'seg', style: 'margin-top:16px' }, ...[['', 'All'], ['book', 'Books'], ['article', 'Articles']].map(([k, n]) => h('button', { class: k === only ? 'on' : '', onclick: () => again(k, false) }, n))),
      ...part('Reading now', l.filter((x) => x.pct > 0 && x.pct < 100)),
      ...part('Finished', l.filter((x) => x.pct >= 100)),
      ...part('Not started', l.filter((x) => !x.pct)),
      old.length ? h('div', { class: 'lab' }, `Finished and removed (${old.length})`) : null,
      ...old.map((x) => h('div', { class: 'it' }, x.t || 'Book')),
      l.length || old.length ? null : h('p', { class: 'dim' }, only === 'article' ? 'No articles yet. In your browser, tap Share and choose Nightstand.' : 'Nothing here yet.'),
      connected || others.length ? h('p', { class: 'dim', style: 'margin:14px 0 0;font-size:14px' }, 'Devices: ', ['This device', ...others.map(([, x]) => `${x.name || x.model || 'Device'} (${stateOf(x)})`)].join(' · ')) : null,
    ];
  };

  // ---- The page: one number, the goal, and a few closed lines, each with its short answer ----
  const usual = [d.hourTotal >= MIN_HONEST && d.bestHour >= 0 ? fmtHour(d.bestHour) : '', d.activeDays >= 5 && d.bestDow >= 0 ? DAY_FULL[d.bestDow] + 's' : ''].filter(Boolean).join(', ');
  let shut = null; // stops a Gemini answer still being written when its line closes
  const secs = [
    ['when', 'When you read', usual && 'mostly ' + usual, when],
    ['weeks', 'Weeks and months', d.bestWeek ? `best week ${span(d.bestWeek.m)}` : '', weeks],
    ['what', 'What you read', d.topics.length ? `mostly ${d.topics[0].name}` : '', what],
    ['course', 'Finance course', d.course.n ? `${d.course.n} of ${d.course.all} lessons` : d.course.m ? span(d.course.m) : 'not started', () => { const x = d.course, bar = h('i', { class: 'anim' }); bar.style.width = x.n / x.all * 100 + '%'; return [h('div', { class: 'tiles' }, tile(x.n, x.n === 1 ? 'lesson finished' : 'lessons finished', `of ${x.all}`), tile(span(x.m), 'spent on it', 'also in your reading time'), tile(x.week, 'this week', x.week === 1 ? 'lesson' : 'lessons'), tile(x.month, 'this month', x.month === 1 ? 'lesson' : 'lessons')), h('div', { class: 'bar', style: 'margin-top:14px' }, bar), x.quiz.n ? h('p', { class: 'dim', style: 'margin:12px 0 0' }, `Quizzes: ${x.quiz.full}/${x.quiz.n} mastered · ${x.quiz.score}/${x.quiz.total} scenarios right`) : null]; }],
    ['news', 'Finance news', d.news.n ? `${d.news.n} ${d.news.n === 1 ? 'story' : 'stories'} read` : d.news.m ? span(d.news.m) : 'not started', () => { const x = d.news; return [h('div', { class: 'tiles' }, tile(x.n, x.n === 1 ? 'story read' : 'stories read', 'in all'), tile(span(x.m), 'spent on it', 'also in your reading time'), tile(x.week, 'this week', x.week === 1 ? 'story' : 'stories'), tile(x.month, 'this month', x.month === 1 ? 'story' : 'stories'))]; }],
    ...(d.total ? [['ai', 'What Gemini sees', 'ask it', () => [geminiCard({ ...ctx, onClose: (f) => { shut = f; ctx.onClose?.(f); } }, d)]]] : []),
    ['all', 'All books and articles', finishedText(d) && finishedText(d) + ' finished', everything],
  ];
  const els = new Map(), put = (k) => els.get(k).body.replaceChildren(...els.get(k).make().filter(Boolean));
  const toggle = (k) => {
    const me = els.get(k), box = document.querySelector('#sheet'), y = me.btn.getBoundingClientRect().top, opening = me.body.hidden;
    shut?.(); shut = null;
    for (const [n, e] of els) { const on = n === k && opening; e.btn.setAttribute('aria-expanded', String(on)); e.body.hidden = !on; if (!on) e.body.replaceChildren(); }
    if (opening) put(k);
    if (box) box.scrollTop += me.btn.getBoundingClientRect().top - y; // the tapped line stays under the finger
  };
  const lines = secs.map(([k, name, ans, make]) => {
    const btn = h('button', { class: 'st-line', 'aria-expanded': 'false', onclick: () => toggle(k) }, h('span', { class: 'st-n' }, name), h('span', { class: 'st-a dim' }, ans), h('i', { class: 'st-v', 'aria-hidden': 'true' })), body = h('div', { class: 'st-body', hidden: true });
    els.set(k, { btn, body, make }); return h('div', { class: 'st-sec', 'data-k': k }, btn, body);
  });

  sheet('Your reading',
    h('p', { class: 'st-big' }, h('b', {}, span(d.thisWeek)), ' this week'),
    h('p', { class: 'dim st-under' }, !d.total ? 'Your reading time will show here.' : [weekDiffText(d.thisWeek, d.lastWeek, span), d.curStreak > 1 ? `${d.curStreak} days in a row` : ''].filter(Boolean).join(' · ')),
    goalCard(ctx, d),
    h('div', { class: 'st-lines' }, ...lines));
  const sh = document.querySelector('#sheet');
  if (sh) sh.classList.add('full');
}
