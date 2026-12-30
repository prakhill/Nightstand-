// Hands the home screen widgets (src/.../Widgets.java) what they show. Nothing is worked out when no widget is on the home screen.
import { S } from './store.js';
import * as Cloud from './cloud.js';
import { computeStats, goalState } from './stats.js';
import * as News from './news.js';

const TWO = (n) => String(n).padStart(2, '0'), key = (d) => `${d.getFullYear()}-${TWO(d.getMonth() + 1)}-${TWO(d.getDate())}`;
let course = null, last = '';
const lessons = async () => (course ||= await fetch('learn/course.json').then((r) => r.json()).then((c) => c.parts.flatMap((p) => p.l.map(([id, t, , min]) => ({ id, t, s: `${p.p}${min ? ` · ${min} min` : ''}` })))).catch(() => null)) || [];
const small = async (blob) => { // a cover of 90 x 128, as Android's widgets have little room
  const im = await createImageBitmap(blob), c = document.createElement('canvas'), k = Math.max(90 / im.width, 128 / im.height); c.width = 90; c.height = 128;
  c.getContext('2d').drawImage(im, (90 - im.width * k) / 2, (128 - im.height * k) / 2, im.width * k, im.height * k); im.close?.(); return c.toDataURL('image/webp', .8).split(',')[1];
};
export async function contents({ kindOf, pctOf, categoryOf }, now = new Date()) {
  const read = [...S.books].filter(([, b]) => b.opened && !b.done && pctOf(b) < 100).sort((a, b) => b[1].opened - a[1].opened).slice(0, 20).map(([id, b]) => ({ id, t: (b.title || 'Untitled').slice(0, 140), p: pctOf(b), a: b.web || kindOf(b) === 'article' ? 1 : 0 }));
  const days = {}, old = {}, from = key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 65)), rd = Cloud.readDays(); for (const [k, n] of Object.entries(rd.sum)) if (k >= from) days[k] = Math.max(1, Math.round(n)); for (const k in rd.old) if (k >= from) old[k] = 1;
  const st0 = computeStats({ S, Cloud, pctOf, kindOf, categoryOf }, now), fins = st0.finDates, goals = {}; for (const g of goalState(S.marks.get('cfg-goal') || {}, fins, now)) goals[g.k] = [g.done, g.n];
  const all = await lessons(), st = S.marks.get('cfg-learn') || {}, done = st.done || {}, at = Math.max(0, all.findIndex((l) => l.id === st.at?.id));
  const learn = [...all.slice(at), ...all.slice(0, at)].filter((l) => !done[l.id]).slice(0, 8), news = News.forWidget();
  return { read, u: 'pages', days, old, goals, done: fins.length, row: st0.curStreak || 0, learn, news };
}
export async function push(c) {
  const N = window.Native; if (!N?.widgets || !S.booted || !N.widgetsOn()) return;
  const d = await contents(c), s = JSON.stringify(d); if (s === last) return;
  for (const { id } of d.read) if (!N.widgetCover(id, '')) { const b = await S.getFile('cover:' + id).catch(() => null); if (b instanceof Blob) await small(b).then((x) => N.widgetCover(id, x)).catch(() => {}); }
  N.widgets(s); last = s;
}
