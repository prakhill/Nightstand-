// Word-scramble-to-simplify animation for the Bulb button (used in Books and Finance News).
// Respects prefers-reduced-motion and E-ink mode; preserves exact whitespace/punctuation so layout stays rock-steady.
const LOW = 'abcdefghijkmnopqrstuvwxyz', UP = 'ABCDEFGHJKLMNPQRSTUVWXYZ', DIG = '0123456789';
const pick = (ch) => {
  if (ch >= 'a' && ch <= 'z') return LOW[(Math.random() * LOW.length) | 0];
  if (ch >= 'A' && ch <= 'Z') return UP[(Math.random() * UP.length) | 0];
  if (ch >= '0' && ch <= '9') return DIG[(Math.random() * DIG.length) | 0];
  return ch;
};

const skipMotion = () => {
  try {
    if (document.documentElement.dataset.paper === 'ink') return true;
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch { return false; }
};

function textNodes(root, maxChars = 14000) {
  const out = [];
  if (!root) return out;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (!n.nodeValue || !/\S/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
      const p = n.parentElement;
      if (!p || p.closest('script,style,button,input,textarea,.nw-bulb-banner,.nw-status,table')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let total = 0, n;
  while ((n = w.nextNode()) && total < maxChars) {
    out.push({ n, orig: n.nodeValue, start: total });
    total += n.nodeValue.length;
  }
  return out;
}

/** Gentle continuous scramble wave while Gemini is rewriting/simplifying. Returns a stop(restore) function. */
export function startScrambleWait(root) {
  if (!root || skipMotion()) return () => {};
  const nodes = textNodes(root, 6000);
  if (!nodes.length) return () => {};
  let alive = true, raf = 0, last = 0, phase = 0;
  const step = (ts) => {
    if (!alive) return;
    if (ts - last >= 55) {
      last = ts; phase = (phase + 0.14) % 6.28;
      for (let i = 0; i < nodes.length; i++) {
        const { n, orig } = nodes[i];
        if (!n.isConnected) continue;
        let out = '';
        for (let j = 0; j < orig.length; j++) {
          const ch = orig[j];
          // Soft wave: roughly 40% of letters cycle each tick so the text visibly shimmers & rearranges
          out += ((i * 7 + j * 3 + ((phase * 10) | 0)) % 5 < 2) ? pick(ch) : ch;
        }
        n.nodeValue = out;
      }
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return (restore = true) => {
    if (!alive) return;
    alive = false; cancelAnimationFrame(raf);
    if (restore) for (const { n, orig } of nodes) if (n.isConnected) n.nodeValue = orig;
  };
}

/** Crisp top-to-bottom unscramble sweep: letters scramble briefly and lock cleanly into the final simplified words. */
export function animateResolve(root, ms = 540) {
  if (!root || skipMotion()) return () => {};
  const nodes = textNodes(root, 12000);
  if (!nodes.length) return () => {};
  const total = Math.max(1, nodes.at(-1).start + nodes.at(-1).orig.length);
  let alive = true, raf = 0, t0 = 0, last = 0, guard = 0;
  root.setAttribute('aria-busy', 'true');
  const finish = () => {
    if (!alive) return;
    alive = false; cancelAnimationFrame(raf); clearTimeout(guard);
    for (const { n, orig } of nodes) if (n.isConnected) n.nodeValue = orig;
    root.removeAttribute('aria-busy');
  };
  guard = setTimeout(finish, ms + 260);
  const step = (ts) => {
    if (!alive) return;
    if (!t0) t0 = ts;
    const p = Math.min(1, (ts - t0) / ms);
    if (p >= 1) return finish();
    if (ts - last >= 32) {
      last = ts;
      const head = p * 1.28; // wave front moves smoothly past 1.0 so trailing characters finish locking
      for (const { n, orig, start } of nodes) {
        if (!n.isConnected) continue;
        const nStart = start / total, nEnd = (start + orig.length) / total;
        if (head - 0.28 >= nEnd) { if (n.nodeValue !== orig) n.nodeValue = orig; continue; }
        let out = '';
        for (let j = 0; j < orig.length; j++) {
          const ch = orig[j], pos = (start + j) / total;
          if (pos <= head - 0.22) out += ch;
          else if (pos <= head + 0.18) out += pick(ch);
          else out += (j % 3 === 0 ? pick(ch) : ch);
        }
        n.nodeValue = out;
      }
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return finish;
}
