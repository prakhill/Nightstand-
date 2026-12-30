// Weekly 2-Minute Recall Review: spaced recall cards from looked-up words, book highlights/notes,
// completed Finance Course lessons and module quizzes, and read Finance News stories. Review progress syncs via More ('recall').
import * as More from './more.js';
import { QUIZ_BANK } from './learn.js';

const DAY_MS = 864e5;

export async function buildDeck(S, now = Date.now()) {
  const rev = More.items('recall');
  const dueScore = (k, created) => {
    const r = rev[k];
    if (!r || r.x) return created || now; // never reviewed yet: high priority
    if ((r.next || 0) <= now) return (r.next || 0) - 1e12; // overdue: top priority
    return Infinity; // not due yet
  };

  const cards = [];

  // 1. Looked-up words
  for (const [k, v] of More.live('words')) {
    const id = 'w:' + k;
    cards.push({
      id, kind: 'Word looked up',
      prompt: `What does “${v.w}” mean?`,
      hint: v.s ? `“${v.s}”` : '',
      answer: v.d,
      where: S.books.has(v.b) ? `${S.books.get(v.b).title}, p. ${v.p}` : '',
      open: S.books.has(v.b) ? { type: 'book', id: v.b, p: v.p, o: v.o || 0 } : null,
      due: dueScore(id, v.at),
    });
  }

  // 2. Book highlights & notes
  for (const [k, m] of S.marks) {
    if ((m.t !== 'hl' && m.t !== 'note') || !S.books.has(m.book) || (!m.q && !m.n)) continue;
    const id = 'm:' + k, b = S.books.get(m.book);
    cards.push({
      id, kind: m.n ? 'Your note' : 'Highlight',
      prompt: m.q ? `“${m.q.slice(0, 220)}${m.q.length > 220 ? '…' : ''}”` : `Note from ${b.title} (p. ${m.p})`,
      hint: m.q && m.n ? 'What note or takeaway did you write on this passage?' : `From ${b.title}, page ${m.p}`,
      answer: m.n || m.q,
      where: `${b.title}, p. ${m.p}`,
      open: { type: 'book', id: m.book, p: m.p, o: m.o || 0 },
      due: dueScore(id, m.at || m.updated),
    });
  }

  // 3. Completed Finance Course lessons
  const doneMap = S.marks.get('cfg-learn')?.done || {};
  const doneIds = Object.keys(doneMap);
  if (doneIds.length) {
    try {
      const r = await fetch('learn/course.json');
      if (r.ok) {
        const course = await r.json();
        for (const part of course.parts || []) {
          for (const meta of part.l || []) {
            if (!(meta[0] in doneMap)) continue;
            const id = 'c:' + meta[0];
            cards.push({
              id, kind: 'Finance course',
              prompt: `Core idea of “${meta[1]}”?`,
              hint: `Part: ${part.p}`,
              answer: meta[2],
              where: `Course · ${part.p}`,
              open: { type: 'lesson', id: meta[0] },
              due: dueScore(id, Date.parse(doneMap[meta[0]] + 'Z') || now),
            });
          }
        }
      }
    } catch { /* offline or unavailable */ }
  }

  // 4. Read Finance News stories
  try {
    const ed = JSON.parse(localStorage.getItem('ns-news-v1') || 'null');
    const log = JSON.parse(localStorage.getItem('ns-news-log') || '{}') || {};
    if (ed) {
      const marks = More.items('newsread');
      for (const s of [...(ed.india || []), ...(ed.global || []), ...Object.values(ed.tabs || {}).flatMap((t) => t.items || [])]) {
        if (marks[s.id] ? !marks[s.id].r : !ed.read?.[s.id] && !log[s.id]) continue;
        const id = 'n:' + s.id;
        cards.push({
          id, kind: 'Finance news',
          prompt: s.title,
          hint: `From ${s.source} · Recall what happened and what it affects.`,
          answer: s.summary || `Read in your ${ed.day} Finance News briefing.`,
          where: `Finance news · ${s.source}`,
          open: { type: 'news' },
          due: dueScore(id, log[s.id] || s.at),
        });
      }
    }
  } catch { /* ignore */ }

  // 5. Module quizzes: missed scenarios first, the ones you got right again after a week
  for (const [mod, r] of More.live('quiz')) {
    for (const x of QUIZ_BANK[mod] || []) {
      const id = 'q:' + x.id, missed = !!r.missed?.includes(x.id), old = rev[id];
      let due = !old || old.x || (old.at || 0) < (r.at || 0) ? (missed ? r.at : r.at + 7 * DAY_MS) : dueScore(id, r.at); // a newer try counts more than an older review
      if (due > now && due > r.at) due = Infinity;
      cards.push({
        id, kind: missed ? 'Quiz scenario you missed' : 'Quiz scenario',
        prompt: x.q,
        hint: x.options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('  '),
        answer: `${x.options[x.answer]}\n\n${x.why}`,
        where: 'Course · Module quiz',
        open: { type: 'lesson', id: mod },
        due: missed ? due - 2e12 : due,
      });
    }
  }

  const due = cards.filter((c) => Number.isFinite(c.due)).sort((a, b) => a.due - b.due);
  // Balance across sources so a 5-card review mixes words, highlights, course, and news when available
  const picked = [], byKind = new Map(), rest = [];
  for (const c of due) {
    const n = byKind.get(c.kind) || 0;
    if (n < 2 && picked.length < 5) { byKind.set(c.kind, n + 1); picked.push(c); }
    else rest.push(c);
  }
  for (const c of rest) if (picked.length < 5) picked.push(c);
  return { total: cards.length, due: due.length, deck: picked };
}

export async function openRecall(ctx) {
  const { S, h, sheet, closeSheet, syncSoon, goTo, goLesson, openNews } = ctx;
  sheet('Recall review', h('p', { class: 'dim', role: 'status' }, 'Preparing your cards…'));
  const { total, deck } = await buildDeck(S);

  if (!total) {
    sheet('Recall review',
      h('p', {}, 'Nothing to review yet. Look up a word, highlight a passage, finish a Finance Course lesson, or read a Finance News story — your recall cards will build automatically.'),
      h('button', { class: 'btn', style: 'width:100%', onclick: closeSheet }, 'Close'));
    return;
  }
  if (!deck.length) {
    sheet('Recall review',
      h('p', {}, `You are all caught up across ${total} ${total === 1 ? 'item' : 'items'}. New cards will be ready as they come due.`),
      h('button', { class: 'btn', style: 'width:100%', onclick: closeSheet }, 'Done'));
    return;
  }

  let idx = 0, gotCount = 0;
  const show = () => {
    if (idx >= deck.length) {
      sheet('Recall complete',
        h('p', {}, `Reviewed ${deck.length} ${deck.length === 1 ? 'card' : 'cards'} (${gotCount} solid, ${deck.length - gotCount} queued to revisit soon).`),
        h('button', { class: 'btn', style: 'width:100%', onclick: closeSheet }, 'Done'));
      return;
    }
    const c = deck[idx];
    const bar = h('i', { class: 'anim' }); bar.style.width = ((idx + 1) / deck.length * 100) + '%';
    const ansBox = h('div', { class: 'it', hidden: true, style: 'margin-top:12px' },
      h('p', { style: 'margin:0;white-space:pre-wrap' }, c.answer),
      c.where ? h('small', { class: 'dim', style: 'display:block;margin-top:6px' }, c.where) : null);

    const rateRow = h('div', { class: 'row', hidden: true, style: 'margin-top:14px' },
      h('button', { class: 'btn q grow', onclick: async () => {
        await More.setItem('recall', c.id, { next: Date.now() + DAY_MS, n: 0 });
        syncSoon?.(); idx++; show();
      } }, 'Review soon'),
      h('button', { class: 'btn grow', onclick: async () => {
        const old = More.items('recall')[c.id], n = (old?.n || 0) + 1;
        await More.setItem('recall', c.id, { next: Date.now() + Math.min(30, n * 7) * DAY_MS, n });
        syncSoon?.(); gotCount++; idx++; show();
      } }, 'Got it'));

    const revealBtn = h('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: () => {
      ansBox.hidden = false; rateRow.hidden = false; revealBtn.hidden = true;
    } }, 'Show answer');

    const jumpBtn = c.open ? h('button', { class: 'chip', style: 'margin-top:12px', onclick: () => {
      closeSheet();
      if (c.open.type === 'book') goTo?.(c.open.id, c.open.p, c.open.o);
      else if (c.open.type === 'lesson') goLesson?.(c.open.id);
      else if (c.open.type === 'news') openNews?.();
    } }, c.open.type === 'lesson' ? 'Open lesson' : c.open.type === 'news' ? 'Open Finance News' : 'Open page') : null;

    sheet(`Recall · ${idx + 1} of ${deck.length}`,
      h('div', { class: 'bar', style: 'margin:4px 0 14px' }, bar),
      h('div', { class: 'lab', style: 'margin-top:0' }, c.kind),
      h('p', { style: 'font-size:18px;font-weight:600;line-height:1.4;margin:6px 0' }, c.prompt),
      c.hint ? h('p', { class: 'dim', style: 'margin:0' }, c.hint) : null,
      revealBtn,
      ansBox,
      rateRow,
      jumpBtn);
  };
  show();
}
