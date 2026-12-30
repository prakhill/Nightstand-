// Gemini explanation client: consent, session token via gate.js, SSE streaming (UTF-8 & split-line safe),
// IndexedDB cache (newest 200, never synced), and append-only rAF DOM renderer (zero innerHTML).
const BASE = 'https://nightstand-ai.pages.dev';
const CONSENT_KEY = 'ns-ai-ok';
const SESS_KEY = 'ns-ai-sess';
const CACHE_IDX = 'ai:index';
const CACHE_MAX = 200;
const FIRST_WORD_MS = 25000;
const SESS_MAX_AGE = 175 * 864e5; // refresh slightly before 180-day expiry

const clip = (s, n) => {
  const t = typeof s === 'string' ? s : String(s || '');
  return t.length <= n ? t : t.slice(0, n);
};

export function hasConsent() {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === '1' ? true : v === '0' ? false : null;
  } catch { return null; }
}
export function setConsent(ok) {
  try { localStorage.setItem(CONSENT_KEY, ok ? '1' : '0'); } catch { /* ignore */ }
}

function readSess() {
  try {
    const o = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
    if (o?.s && typeof o.s === 'string' && Date.now() - (o.at || 0) < SESS_MAX_AGE) return o.s;
  } catch { /* ignore */ }
  return '';
}
function saveSess(s) {
  try { localStorage.setItem(SESS_KEY, JSON.stringify({ s, at: Date.now() })); } catch { /* ignore */ }
}
export function clearSess() {
  try { localStorage.removeItem(SESS_KEY); } catch { /* ignore */ }
}

// SHA-256 hex digest of mode + question + title + text for on-device cache keys.
export async function cacheKey(mode, question, title, text) {
  const raw = [mode || 'explain', question || '', title || '', text || ''].join('\0');
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return 'ai:' + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback if crypto.subtle is unavailable.
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return 'ai:' + (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0') + raw.length.toString(16);
}

export async function getCached(S, mode, question, title, text) {
  if (!S?.getFile) return null;
  const k = await cacheKey(mode, question, title, text);
  const v = await S.getFile(k).catch(() => null);
  return v && typeof v.text === 'string' && v.text.trim() ? v : null;
}

export async function putCached(S, mode, question, title, text, answer, left) {
  if (!S?.putFile || !answer || !answer.trim()) return;
  const k = await cacheKey(mode, question, title, text);
  const at = Date.now();
  await S.putFile(k, { text: answer, mode, question: question || '', title: title || '', at, left: left ?? null }).catch(() => {});
  let idx = await S.getFile(CACHE_IDX).catch(() => null);
  if (!Array.isArray(idx)) idx = [];
  idx = idx.filter((x) => x && x.k && x.k !== k);
  idx.push({ k, at });
  if (idx.length > CACHE_MAX) {
    const drop = idx.splice(0, idx.length - CACHE_MAX);
    for (const d of drop) await S.dropFile?.(d.k).catch?.(() => {});
  }
  await S.putFile(CACHE_IDX, idx).catch(() => {});
}

// Obtain Google access token from gdrive.js (aiToken is added by another coder; do not edit gdrive.js).
async function googleToken(fresh = false) {
  if (navigator.onLine === false) throw { code: 'offline' };
  let mod;
  try {
    mod = await import('./gdrive.js');
  } catch {
    throw { code: 'unavailable' };
  }
  if (typeof mod?.aiToken !== 'function') throw { code: 'unavailable' };
  try {
    const t = await mod.aiToken(fresh);
    if (!t || typeof t !== 'string') throw { code: 'auth' };
    return t;
  } catch (e) {
    const code = e?.code;
    if (code === 'offline' || code === 'auth' || code === 'play' || code === 'unavailable') throw { code };
    throw { code: 'offline' };
  }
}

async function fetchSession(freshGoogle, signal) {
  const gt = await googleToken(freshGoogle);
  let r;
  const ac = new AbortController(), stop = () => ac.abort(), timer = setTimeout(stop, FIRST_WORD_MS); // a silent server must not keep the reader waiting for ever
  signal?.addEventListener('abort', stop, { once: true });
  try {
    r = await fetch(BASE + '/api/session', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + gt },
      signal: ac.signal,
    });
  } catch (e) {
    if (signal?.aborted) throw { code: 'abort' };
    throw { code: ac.signal.aborted ? 'busy' : 'offline' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
  if (r.status === 401) throw { code: 'auth' };
  if (r.status === 429) {
    const j = await r.json().catch(() => ({}));
    throw { code: j?.err === 'limit' ? 'limit' : 'busy' };
  }
  if (!r.ok) throw { code: 'busy' };
  const j = await r.json().catch(() => null);
  if (!j?.s || typeof j.s !== 'string') throw { code: 'busy' };
  saveSess(j.s);
  return j.s;
}

async function ensureSession(fresh, signal) {
  if (!fresh) {
    const cur = readSess();
    if (cur) return cur;
  }
  return fetchSession(fresh, signal);
}

// Clamp every request field to the server's exact hard limits.
export function buildBody(p) {
  const mode = ['explain', 'simpler', 'hindi', 'ask', 'stats', 'rewrite', 'news', 'newsask', 'books', 'brief', 'xray', 'table', 'recap', 'map'].includes(p.mode) ? p.mode : 'explain';
  const limit = ({ news: 9000, newsask: 9000, books: 9000, table: 9000, recap: 10000, map: 10000 })[mode] || 6000;
  const body = {
    text: clip(p.text, limit),
    before: clip(p.before, 3000),
    title: clip(p.title, 200),
    author: clip(p.author, 200),
    chapter: clip(p.chapter, 200),
    mode,
  };
  if (p.after) body.after = clip(p.after, 1500);
  if (p.about) body.about = clip(p.about, 1500);
  if (p.toc) body.toc = clip(p.toc, 1500);
  if (p.where) body.where = clip(p.where, 80);
  if (Array.isArray(p.related) && p.related.length) {
    body.related = p.related.slice(0, 4).map((x) => clip(x, 700));
  }
  if (p.question) body.question = clip(p.question, 400);
  if (mode !== 'explain' && p.prev) body.prev = clip(p.prev, 4000);
  return body;
}

// while a question is being typed, or the bulb comes into view: the line to the server is ready before it is sent (only after the reader agreed to Gemini)
let warmAt = 0;
export async function warm() {
  if (hasConsent() !== true || navigator.onLine === false || Date.now() - warmAt < 6e4) return;
  warmAt = Date.now();
  if (readSess()) await fetch(BASE + '/api/explain', { method: 'OPTIONS' }).catch(() => {}); // without a pass nothing is asked here: Google could put a question on the screen
}

// Stream an explanation from /api/explain with 1× session refresh on 401 and 25 s first-word timeout.
/** How many questions are left today, as the server last said; null when it said nothing yet today. */
export const leftToday = () => { try { const [d, n] = JSON.parse(localStorage.getItem('ns-ai-left')); return d === new Date().toISOString().slice(0, 10) ? n : null; } catch { return null; } };
export async function streamExplain(params, { signal, onDelta, onDone } = {}) {
  if (signal?.aborted) throw { code: 'abort' };
  if (navigator.onLine === false) throw { code: 'offline' };
  const bodyStr = JSON.stringify(buildBody(params));
  let retried = false;
  for (;;) {
    const sess = await ensureSession(retried, signal);
    const ac = new AbortController();
    const onOuterAbort = () => ac.abort();
    signal?.addEventListener('abort', onOuterAbort, { once: true });
    let timedOut = false, timer;
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => { timedOut = true; ac.abort(); }, FIRST_WORD_MS); }; // starts again with every word
    wait();
    let r;
    try {
      r = await fetch(BASE + '/api/explain', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + sess,
          'Content-Type': 'application/json',
        },
        body: bodyStr,
        signal: ac.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
      if (signal?.aborted) throw { code: 'abort' };
      if (timedOut) throw { code: 'busy' };
      throw { code: 'offline' };
    }

    if (r.status === 401) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
      clearSess();
      if (!retried) { retried = true; continue; }
      throw { code: 'auth' };
    }
    if (r.status === 429) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
      const j = await r.json().catch(() => ({}));
      throw { code: j?.err === 'limit' ? 'limit' : 'busy' };
    }
    if (!r.ok || !r.body) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
      throw { code: r.status === 400 ? 'bad' : 'busy' };
    }

    const reader = r.body.getReader();
    const dec = new TextDecoder('utf-8');
    let buf = '', left = null, doneFlag = false, full = '';
    const handleLine = (rawLine) => {
      const line = rawLine.replace(/\r$/, '');
      if (!line || line.startsWith(':')) return;
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if (!payload) return;
      let j;
      try { j = JSON.parse(payload); } catch { return; }
      if (j.err) {
        throw { code: j.err === 'limit' ? 'limit' : j.err === 'auth' ? 'auth' : 'busy', partial: full };
      }
      if (typeof j.t === 'string' && j.t.length) {
        wait();
        full += j.t;
        onDelta?.(j.t);
      }
      if (j.done) {
        doneFlag = true;
        if (typeof j.left === 'number') { left = j.left; try { localStorage.setItem('ns-ai-left', JSON.stringify([new Date().toISOString().slice(0, 10), left])); } catch { /* fine */ } }
      }
    };
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          handleLine(line);
        }
      }
      buf += dec.decode();
      if (buf) handleLine(buf);
    } catch (e) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
      reader.cancel().catch(() => {});
      if (signal?.aborted) throw { code: 'abort' };
      if (timedOut) throw { code: 'busy', partial: full };
      if (e?.code) throw e;
      throw { code: 'offline', partial: full };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
    }
    if (!full.trim() && !doneFlag) throw { code: 'busy' };
    onDone?.({ text: full, left });
    return { text: full, left, whole: doneFlag };
  }
}

// Parse inline **bold** safely into DOM nodes (never innerHTML).
function appendInline(el, text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.append(document.createTextNode(part.slice(2, -2)));
      el.append(strong);
    } else {
      el.append(document.createTextNode(part));
    }
  }
}

// Append-only, rAF-batched DOM writer for streamed plain text with simple marks (## , - , **bold**).
// Completed paragraphs/headings/lists are never re-rendered; no scroll jumps.
export function createStreamView(container) {
  let pending = '', fullText = '', raf = 0;
  let lineBuf = '', curEl = null, curKind = '', curList = null, curTextNode = null, curHasStar = false;

  const closeList = () => { curList = null; };
  const startLine = (kind, content) => {
    curKind = kind;
    curHasStar = content.includes('**');
    if (kind === 'h') {
      closeList();
      curEl = document.createElement('h4');
      curEl.className = 'ai-h';
      container.append(curEl);
    } else if (kind === 'li') {
      if (!curList) {
        curList = document.createElement('ul');
        curList.className = 'ai-ul';
        container.append(curList);
      }
      curEl = document.createElement('li');
      curList.append(curEl);
    } else {
      closeList();
      curEl = document.createElement('p');
      curEl.className = 'ai-p';
      container.append(curEl);
    }
    if (curHasStar) {
      curTextNode = null;
      appendInline(curEl, content);
    } else {
      curTextNode = document.createTextNode(content);
      curEl.append(curTextNode);
    }
  };

  const renderActive = (text, finalize = false) => {
    if (!text) {
      if (finalize) { curEl = null; curTextNode = null; curKind = ''; curHasStar = false; }
      return;
    }
    let kind = 'p', body = text;
    if (text.startsWith('## ')) { kind = 'h'; body = text.slice(3); }
    else if (text.startsWith('- ')) { kind = 'li'; body = text.slice(2); }
    // Wait to commit a heading/list marker only if lineBuf is still just "#" or "##" or "-".
    if (!curEl || curKind !== kind) {
      if (curEl && curEl.parentNode) curEl.remove();
      startLine(kind, body);
    } else if (!curHasStar && !body.includes('**') && curTextNode) {
      // Fast append-only path for plain streaming text.
      const prevLen = curTextNode.data.length;
      if (body.length >= prevLen && body.startsWith(curTextNode.data)) {
        curTextNode.appendData(body.slice(prevLen));
      } else {
        curTextNode.data = body;
      }
    } else {
      curHasStar = true;
      curTextNode = null;
      while (curEl.firstChild) curEl.removeChild(curEl.firstChild);
      appendInline(curEl, body);
    }
    if (finalize) { curEl = null; curTextNode = null; curKind = ''; curHasStar = false; }
  };

  const consumeChunk = (chunk) => {
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];
      if (ch === '\r') continue;
      if (ch === '\n') {
        if (!lineBuf.trim()) {
          if (curEl) { curEl = null; curTextNode = null; curKind = ''; curHasStar = false; }
          closeList();
        } else {
          renderActive(lineBuf, true);
        }
        lineBuf = '';
      } else {
        lineBuf += ch;
      }
    }
    if (lineBuf) {
      // Don't flicker raw "##" or "-" prefix before space arrives.
      if (lineBuf === '#' || lineBuf === '##' || lineBuf === '-') return;
      renderActive(lineBuf, false);
    }
  };

  const flush = () => {
    raf = 0;
    if (!pending) return;
    const chunk = pending;
    pending = '';
    fullText += chunk;
    consumeChunk(chunk);
  };

  return {
    push(delta) {
      if (!delta) return;
      pending += delta;
      if (!raf) raf = requestAnimationFrame(flush);
    },
    finish() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (pending) {
        const chunk = pending;
        pending = '';
        fullText += chunk;
        consumeChunk(chunk);
      }
      if (lineBuf.trim()) renderActive(lineBuf, true);
      lineBuf = '';
      curEl = null; curTextNode = null; curKind = ''; curHasStar = false;
      closeList();
      return fullText;
    },
    text() { return fullText + pending; },
    cancel() { if (raf) { cancelAnimationFrame(raf); raf = 0; } pending = ''; },
  };
}
