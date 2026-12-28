// Annual Report & Research PDF Finance X-Ray: samples financial/risk/summary pages, streams Gemini's structured breakdown,
// and turns every [p. N] citation into a one-tap jump straight to page N inside the PDF.
import * as AI from './ai.js';

const TOC_HINT = /\b(highlight|summary|financial|balance sheet|profit|loss|cash flow|management|md&a|risk|outlook|guidance|chairman|director|performance|segment|key ratio|debt|borrow|valuation|conclusion|executive)\b/i;

export function pickXrayPages(N, toc = []) {
  const picked = new Set([1]);
  if (N >= 2) picked.add(2);
  // Prioritise financial/risk/summary sections from table of contents
  for (const t of toc || []) {
    if (t?.p >= 1 && t.p <= N && TOC_HINT.test(t.t || '')) {
      picked.add(t.p);
      if (picked.size >= 8) break;
    }
  }
  // Spread remaining budget across the whole document so middle/end financials are always covered
  const target = Math.min(N, 12);
  for (let i = 0; i < target && picked.size < target; i++) {
    const p = 1 + Math.round(i * (N - 1) / Math.max(1, target - 1));
    picked.add(p);
  }
  return [...picked].sort((a, b) => a - b);
}

async function samplePages(R) {
  const pages = pickXrayPages(R.N || 1, R.toc || []);
  const chunks = [];
  const perPage = Math.max(260, Math.floor(5500 / Math.max(1, pages.length)));
  for (const p of pages) {
    const raw = await R.x?.raw?.(p).catch(() => null);
    const t = String(raw?.text || '').replace(/\s+/g, ' ').trim();
    if (t.length < 25) continue;
    chunks.push(`[p. ${p}] ${t.slice(0, perPage)}`);
  }
  return { pages, text: chunks.join('\n\n').slice(0, 5900) };
}

// Render X-Ray markdown safely into DOM nodes with clickable [p. N] page-jump buttons (zero innerHTML)
function renderXrayDom(host, text, maxPage, onJump, h) {
  host.replaceChildren();
  let ul = null;
  const appendRich = (parent, line) => {
    const parts = String(line || '').split(/(\*\*[^*]+\*\*|\[p\.\s*\d+\])/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
        parent.append(h('strong', {}, part.slice(2, -2)));
      } else {
        const pm = part.match(/^\[p\.\s*(\d+)\]$/);
        if (pm) {
          const pg = Math.max(1, Math.min(maxPage || 1, Number(pm[1])));
          parent.append(h('button', {
            type: 'button',
            class: 'chip',
            style: 'min-height:28px;padding:0 9px;margin:0 3px;font-size:12.5px;vertical-align:baseline',
            onclick: () => onJump(pg),
          }, `p. ${pg} →`));
        } else {
          parent.append(document.createTextNode(part));
        }
      }
    }
  };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { ul = null; continue; }
    if (line.startsWith('## ')) {
      ul = null;
      host.append(h('div', { class: 'lab', style: 'margin-top:16px' }, line.slice(3).trim()));
    } else if (/^[-*•]\s+/.test(line)) {
      if (!ul) { ul = h('ul', { style: 'margin:6px 0 10px;padding-left:18px' }); host.append(ul); }
      const li = h('li', { style: 'margin:6px 0;line-height:1.5' });
      appendRich(li, line.replace(/^[-*•]\s+/, ''));
      ul.append(li);
    } else {
      ul = null;
      const p = h('p', { style: 'margin:6px 0 10px;line-height:1.55' });
      appendRich(p, line);
      host.append(p);
    }
  }
}

export async function openXray(ctx) {
  const { R, S, h, sheet, closeSheet, toast, jump, connectSheet, onClose } = ctx;
  const b = S.books.get(R.id);
  if (!b || !R.x) return;
  const title = b.title || 'This document';

  if (AI.hasConsent() !== true) {
    sheet('Finance X-Ray',
      h('p', {}, 'To extract headline numbers, strengths, red flags and clickable page jumps, sampled pages of this document are sent to Google Gemini. You are asked this only once.'),
      h('button', { class: 'btn', style: 'width:100%', onclick: () => { AI.setConsent(true); openXray(ctx); } }, 'Allow and run X-Ray'));
    return;
  }

  let ac = null;
  const run = async (force = false) => {
    ac?.abort();
    ac = new AbortController();
    const status = h('p', { class: 'dim', role: 'status' }, 'Sampling key pages across this document…');
    const out = h('div');
    const actions = h('div', { class: 'row', style: 'margin-top:14px;flex-wrap:wrap', hidden: true });
    sheet('Finance X-Ray', h('p', { class: 'dim', style: 'margin:0 0 10px' }, title), status, out, actions);
    onClose?.(() => ac?.abort());

    const { pages, text } = await samplePages(R);
    if (ac.signal.aborted) return;
    if (text.length < 120) {
      status.textContent = 'There is too little selectable text in this document for an X-Ray (if it is a scanned PDF, read its pages first).';
      return;
    }

    const cacheSig = `${b.drive?.sha || R.id}:${R.N}`;
    const finishUi = (ans) => {
      status.textContent = `Analysed ${pages.length} sampled pages of ${R.N}. Tap any page chip to jump there.`;
      renderXrayDom(out, ans, R.N, (pg) => { closeSheet(); jump(pg, 0); }, h);
      actions.hidden = false;
      actions.replaceChildren(
        h('button', { class: 'chip', onclick: async () => {
          const k = `${R.id}/xray`;
          await S.save('marks', k, { t: 'note', book: R.id, p: 1, o: 0, n: `Finance X-Ray: ${title}\n\n${ans}`, at: Date.now() });
          toast('Finance X-Ray saved in Notes');
        } }, 'Save in Notes'),
        h('button', { class: 'chip', onclick: () => run(true) }, 'Run again'),
      );
    };

    if (!force) {
      const cached = await AI.getCached(S, 'xray', cacheSig, title, text).catch(() => null);
      if (ac.signal.aborted) return;
      if (cached?.text) return finishUi(cached.text);
    }

    status.textContent = `Running Finance X-Ray across ${pages.length} pages…`;
    const sv = AI.createStreamView(out);
    try {
      const r = await AI.streamExplain(
        { mode: 'xray', title, author: b.author || '', text },
        { signal: ac.signal, onDelta: (d) => sv.push(d) }
      );
      sv.finish();
      if (ac.signal.aborted) return;
      if (r?.text?.trim()) {
        await AI.putCached(S, 'xray', cacheSig, title, text, r.text, r.left).catch(() => {});
        finishUi(r.text);
      }
    } catch (e) {
      sv.cancel();
      if (e?.code === 'abort' || ac.signal.aborted) return;
      if (e?.code === 'auth' && connectSheet) return connectSheet();
      status.textContent = ({ offline: 'There is no internet right now.', limit: 'Today’s free Gemini limit is used up.', auth: 'Connect Google Drive first.' }[e?.code] || 'Gemini is busy right now. Try again in a minute.');
      actions.hidden = false;
      actions.replaceChildren(h('button', { class: 'btn', onclick: () => run(force) }, 'Try again'));
    }
  };

  run(false);
}
