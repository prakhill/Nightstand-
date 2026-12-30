// Turns fixed PDF pages into flowing text: rows -> paragraphs, headings, lists and cropped figures.
const SEC = 8; // PDF pages laid out together
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };
const modeOf = (pairs) => { const m = new Map(); let best, bn = -1; for (const [k, n] of pairs) { const v = (m.get(k) || 0) + n; m.set(k, v); if (v > bn) { bn = v; best = k; } } return best; };
const ends = (t) => /[.!?:;…]["”’')\]]*$/.test(t);
const bullet = (t) => /^([•●▪■◦‣⁃∙○*–—-]\s|\(?(\d{1,2}|[a-zA-Z]|[ivx]{1,4})[.)]\s)/.test(t);

// where a letter stands inside a piece of text (0 to 1), and which letter stands at such a place: letters are not equally wide, so their widths are measured
let pen = null; const wide = (t) => { pen ||= Object.assign(document.createElement('canvas').getContext('2d'), { font: '40px serif' }); return pen.measureText(t).width; };
export const along = (t, k) => k <= 0 ? 0 : k >= t.length ? 1 : wide(t.slice(0, k)) / (wide(t) || 1);
export const letterAt = (t, at) => { let a = 0, z = t.length; while (a < z) { const m = (a + z) >> 1; if (along(t, m + 1) <= at) a = m + 1; else z = m; } return a; };
export class Extractor {
  constructor(pdf, lib) { this.pdf = pdf; this.lib = lib; this.rawC = new Map(); this.secC = new Map(); this.scans = new Map(); this.N = pdf.numPages; }
  secOf(p) { return Math.floor((p - 1) / SEC); }
  get count() { return Math.ceil(this.N / SEC); }

  // words found on a scanned page
  setScan(n, rows) { this.scans.set(n, rows); this.rawC.delete(n); this.secC.delete(this.secOf(n)); }
  /** Fast plain text for whole-book search without geometric row/column layout work. */
  async textOf(n) {
    if (this.rawC.has(n)) return (await this.rawC.get(n)).text;
    const sc = this.scans.get(n); if (sc) return sc.map((r) => r.t).join(' ');
    const page = await this.pdf.getPage(n), tc = await page.getTextContent();
    let out = ''; for (const it of tc.items) if (it.str) out += (out ? ' ' : '') + it.str;
    return out;
  }
  raw(n) {
    if (!this.rawC.has(n)) {
      this.rawC.set(n, this._raw(n).catch((e) => { this.rawC.delete(n); throw e; }));
      if (this.rawC.size > 24) for (const j of this.rawC.keys()) if (Math.abs(j - n) > 10) { this.rawC.delete(j); break; }
    }
    return this.rawC.get(n);
  }
  async _raw(n) {
    const page = await this.pdf.getPage(n), vp = page.getViewport({ scale: 1 });
    const sc = this.scans.get(n); if (sc) { let o = 0; for (const r of sc) { r.o = o; o += r.t.length + 1; } const b = sc.filter((r) => r.t.length > 12), l = b.length ? [pct(b.map((r) => r.x0), .1), pct(b.map((r) => r.x1), .85)] : [vp.width * .1, vp.width * .9]; return { n, W: vp.width, H: vp.height, rows: sc, text: sc.map((r) => r.t).join(' '), two: false, lim: { L: l, R: l, F: l }, scan: true }; }
    const tc = await page.getTextContent();
    const W = vp.width, H = vp.height, segs = [];
    let s = null, pend = false;
    for (const it of tc.items) {
      if (it.str === undefined) continue;
      const str = it.str.replace(/[\u0000-\u001f\u00ad]/g, '').replace(/\s+/g, ' ');
      if (!str.trim()) { pend = true; continue; }
      const m = this.lib.Util.transform(vp.transform, it.transform);
      const size = Math.hypot(m[2], m[3]) || 1;
      if (Math.abs(m[1]) > .3 * Math.hypot(m[0], m[1])) continue; // rotated text
      const x = m[4], y = m[5], w = it.width;
      if (x < -5 || x > W || y < 0 || y > H + 5) continue;
      const gap = s ? x - s.x1 : 0, big = s ? Math.max(size, s.size) : 0;
      if (s && Math.abs(y - s.y) < .45 * big && gap > -.8 * big && gap < 1.6 * big) {
        if ((pend || gap > .17 * size) && !s.t.endsWith(' ') && !str.startsWith(' ')) s.t += ' ';
        s.map.push([s.t.length, str.length, x, w]); s.t += str; s.x1 = Math.max(s.x1, x + w);
        if (str.length > s.top) { s.size = size; s.font = it.fontName; s.y = y; s.top = str.length; }
      } else segs.push(s = { t: str, x0: x, x1: x + w, y, size, font: it.fontName, top: str.length, map: [[0, str.length, x, w]] });
      pend = false;
    }
    const c = W / 2, wide = segs.filter((g) => g.x1 - g.x0 > .22 * W);
    const L = wide.filter((g) => g.x1 < c + .02 * W).length, R = wide.filter((g) => g.x0 > c - .02 * W).length;
    const crosses = (g) => g.x0 < c - .03 * W && g.x1 > c + .03 * W;
    const two = L >= 10 && R >= 10 && wide.filter(crosses).length < .3 * (L + R);
    let rows = [];
    if (two) {
      let l = [], r = [];
      const flush = () => { rows.push(...this.rows(l, 'L'), ...this.rows(r, 'R')); l = []; r = []; };
      for (const g of [...segs].sort((a, b) => a.y - b.y)) { if (crosses(g)) { flush(); rows.push(...this.rows([g], 'F')); } else (g.x0 + g.x1 < 2 * c ? l : r).push(g); }
      flush();
    } else rows = this.rows(segs, 'F');
    let o = 0; for (const r of rows) { r.o = o; o += r.t.length + 1; }
    const lim = {};
    for (const k of 'LRF') { const rs = rows.filter((r) => r.g === k && r.t.length > 12); lim[k] = rs.length ? [pct(rs.map((r) => r.x0), .1), pct(rs.map((r) => r.x1), .85)] : [W * .1, W * .9]; }
    return { n, W, H, rows, text: rows.map((r) => r.t).join(' '), two, lim };
  }
  rows(segs, g) {
    const out = [];
    for (const s of [...segs].sort((a, b) => a.y - b.y || a.x0 - b.x0)) {
      const r = out[out.length - 1];
      if (r && Math.abs(s.y - r.y) < .5 * Math.min(s.size, r.size)) r.segs.push(s); else out.push({ y: s.y, size: s.size, segs: [s], g });
    }
    for (const r of out) {
      r.segs.sort((a, b) => a.x0 - b.x0); r.t = ''; r.map = [];
      for (const s of r.segs) { if (r.t) r.t += ' '; s.at = r.t.length; for (const [i, l, x, w] of s.map) r.map.push([r.t.length + i, l, x, w]); r.t += s.t; }
      const lead = r.t.length - r.t.trimStart().length; if (lead) { r.t = r.t.slice(lead); r.map.forEach((m) => m[0] -= lead); r.segs.forEach((s) => s.at -= lead); }
      r.t = r.t.trimEnd();
      const b = r.segs.reduce((a, s) => s.t.length > a.t.length ? s : a); r.size = b.size; r.font = b.font;
      r.x0 = r.segs[0].x0; r.x1 = Math.max(...r.segs.map((s) => s.x1));
    }
    return out;
  }

  trim(n, near) { for (const j of this.rawC.keys()) if (Math.abs(j - n) > near) this.rawC.delete(j); const k = this.secOf(n); for (const j of this.secC.keys()) if (Math.abs(j - k) > (near > 5 ? 2 : 1)) this.secC.delete(j); }
  section(k) {
    if (!this.secC.has(k)) {
      this.secC.set(k, this._section(k).catch((e) => { this.secC.delete(k); throw e; }));
      if (this.secC.size > 6) for (const j of this.secC.keys()) if (Math.abs(j - k) > 2) { this.secC.delete(j); break; }
    }
    return this.secC.get(k);
  }
  async _section(k) {
    const a = k * SEC + 1, b = Math.min(this.N, a + SEC - 1), pages = await Promise.all(Array.from({ length: b - a + 1 }, (_, i) => this.raw(a + i)));
    const all = pages.flatMap((p) => p.rows);
    const body = modeOf(all.map((r) => [Math.round(r.size * 2) / 2, r.t.length])) || 10;
    // running headers and footers repeat across pages
    const key = (r) => r.t.replace(/\d+/g, '#').toLowerCase(), seen = new Map();
    const edge = (p, r) => (r.y < p.H * .11 || r.y > p.H * .9) && r.size < body * 1.2; // big type there is a title
    for (const p of pages) for (const x of new Set(p.rows.filter((r) => edge(p, r)).map(key))) seen.set(x, (seen.get(x) || 0) + 1);
    const blocks = []; let cur = null, prev = null;
    const flush = () => { if (cur) blocks.push(cur); cur = null; };
    for (const p of pages) {
      const keep = p.rows.filter((r) => !(edge(p, r) && (seen.get(key(r)) >= 3 || /^[-–\s]*(page\s*)?(\d{1,4}|[ivxl]{1,6})(\s*(of|\/|\|)\s*\d+)?[-–\s]*$/i.test(r.t))));
      if (p.W > p.H * 1.05 || keep.reduce((s, r) => s + r.t.length, 0) < 40) { // slides and scans: show the page itself
        flush(); prev = null;
        const f = await this.ink(p, 0, 0, p.W, p.H, true); if (f) { f.rows = p.rows; f.whole = true; blocks.push(f); } continue; }
      const font = modeOf(keep.map((r) => [r.font, r.t.length]));
      const gaps = []; for (let i = 1; i < keep.length; i++) { const d = keep[i].y - keep[i - 1].y; if (keep[i].g === keep[i - 1].g && d > 2 && Math.abs(keep[i].size - body) < 1) gaps.push(d); }
      const lead = Math.min(pct(gaps, .4) || body * 1.3, body * 2.4);
      const seq = p.scan ? keep : await this.figures(p, keep);
      for (let i = 0; i < seq.length; i++) {
        const r = seq[i];
        if (r.fig) { flush(); blocks.push(r); prev = null; continue; }
        const [l, rt] = p.lim[r.g], cw = Math.max(40, rt - l), next = seq[i + 1];
        const same = prev && prev.page === p.n && prev.g === r.g, gap = same ? r.y - prev.y : 0;
        const bigr = r.size / body, len = r.t.length;
        const alone = (!same || gap > 1.15 * lead) && next && !next.fig && (next.font !== r.font || next.y - r.y > 1.3 * lead);
        let type = 'p';
        if (bigr > 1.13 && len < 200) type = bigr > 1.6 ? 'h1' : 'h2';
        else if (r.font !== font && len < 90 && /^[A-Z0-9“"]/.test(r.t) && !/[.,;:]$/.test(r.t) && r.x1 - r.x0 < .85 * cw && alone && !bullet(r.t.replace(/^\d+[.)]\s/, ''))) type = 'h3';
        else if (bigr < .86) type = 'sm';
        else if (bullet(r.t)) type = 'li';
        const head = type[0] === 'h';
        const cont = cur && prev && (cur.type === type || (cur.type === 'li' && type === 'p')) && Math.abs(prev.size - r.size) < 1.2 && !(type === 'li') && (
          head ? same && gap < r.size * 1.9 :
          same ? gap < 1.45 * lead * Math.max(1, r.size / body) && gap > -1 &&
            !(cur.type !== 'li' && r.x0 > l + .8 * r.size && prev.x0 < l + .5 * r.size && r.x0 < l + 6 * r.size) &&
            !(prev.x1 < rt - .14 * cw && ends(prev.t)) && !(cur.type === 'li' && r.x0 < cur.x0 + 2 && ends(prev.t))
          : !ends(prev.t));
        if (!cont) { flush(); cur = { type, x0: r.x0, runs: [] }; }
        else {
          const last = cur.runs[cur.runs.length - 1];
          if (/[a-z]-\s?$/.test(last.t) && /^[a-z]/.test(r.t)) last.t = last.t.replace(/-\s?$/, ''); else last.t += ' ';
        }
        cur.runs.push({ p: p.n, o: r.o, t: r.t });
        prev = { ...r, page: p.n };
      }
    }
    flush(); for (const p of pages) p.thumb = null; // the small pictures of the pages are no longer needed
    return { k, a, b, blocks, chars: all.reduce((s, r) => s + r.t.length, 0) / pages.length };
  }

  // Tables, charts and pictures do not reflow: crop them from the page instead.
  async figures(p, rows) {
    const { W, H, lim } = p, reg = [];
    const multi = (r) => /^[\s(₹$€£+-]*[\d.,]+\s*[)%]?$/.test(r.t) || r.segs.length >= 3 || (r.segs.length === 2 && /^[\s(₹$€£-]*[\d.,]+[\s)%a-z]*$/i.test(r.segs[1].t));
    const loose = (r) => multi(r) || r.segs.length > 1 || (r.t.length < 24 && r.x1 - r.x0 < .35 * W && !ends(r.t));
    const math = (r) => { const w = r.t.split(/\s+/); return r.t.length < 110 && /[=∑∫√≤≥≈∼~±∂]/.test(r.t) && w.length > 2 && w.filter((x) => x.length < 3 || /[=()[\]\d+−\-*/^σμΔδλΦ]/.test(x)).length >= .6 * w.length; };
    const bit = (r) => r.t.length < 9 && !/[a-z]{3}/i.test(r.t);
    for (let i = 0; i < rows.length; i++) {
      if (!loose(rows[i]) && !math(rows[i])) continue;
      if (math(rows[i]) || (bit(rows[i]) && rows[i + 1] && math(rows[i + 1]))) { // a displayed formula with its fractions and limits
        let e = i; while (rows[e + 1] && rows[e + 1].g === rows[i].g && rows[e + 1].y - rows[e].y < 3 * rows[e].size && (math(rows[e + 1]) || bit(rows[e + 1]))) e++;
        const rs = rows.slice(i, e + 1); reg.push({ i, j: e, x0: Math.min(...rs.map((r) => r.x0)) - 4, x1: Math.max(...rs.map((r) => r.x1)) + 4, y0: rows[i].y - rows[i].size * 1.15, y1: rows[e].y + rows[e].size * .5 }); i = e; continue;
      }
      let j = i, m = 0, last = -1, first = -1, wide = 0; const cols = []; // cols: where the table's later columns start
      const under = (r) => r.segs.length === 1 && cols.some((x) => Math.abs(x - r.x0) < 5); // a wrapped line inside a cell
      const pair = (r, k) => r.segs.length === 2 && [rows[k - 1], rows[k + 1], rows[k + 2]].some((q) => q && q.segs.length > 1 && q.segs.some((s) => Math.abs(s.x0 - r.segs[1].x0) < 5));
      while (j < rows.length && (loose(rows[j]) || under(rows[j])) && rows[j].g === rows[i].g && (j === i || rows[j].y - rows[j - 1].y < H * .12)) { const r = rows[j]; if (multi(r) || pair(r, j)) { m++; last = j; if (first < 0) first = j; if (r.segs.length > 3) wide++; for (const s of r.segs.slice(1)) cols.push(s.x0); } else if (first >= 0 && under(r)) last = j; j++; }
      if (m >= 3 || wide >= 2) {
        const tail = rows[last + 1], e = last + 1 < j && (tail.segs.length > 1 || tail.y - rows[last].y < 1.6 * tail.size) ? last + 1 : last, f = (() => { let q = first; while (q > 0 && q > first - 3 && rows[q - 1].g === rows[first].g && rows[q].y - rows[q - 1].y < 2.2 * rows[q].size && (rows[q - 1].segs.length > 1 || (rows[q - 1].t.length < 24 && rows[q - 1].x0 > rows[first].x0 + 25))) q--; return q; })(), rs = rows.slice(f, e + 1);
        reg.push({ i: f, j: e, x0: Math.min(...rs.map((r) => r.x0)) - 4, x1: Math.max(...rs.map((r) => r.x1)) + 4, y0: rows[f].y - rows[f].size * 1.15, y1: rows[e].y + rows[e].size * .5 });
      }
      i = j - 1;
    }
    const min = Math.max(64, .085 * H), cand = [];
    const add = (i, y0, y1, g) => { const full = g === 'F'; cand.push({ i, y0, y1, x0: full ? W * .03 : lim[g][0] - 6, x1: full ? W * .97 : lim[g][1] + 6 }); };
    rows.forEach((r, i) => {
      const q = rows[i - 1], top = r.y - r.size;
      if (!q) { if (top > .16 * H && r.g === 'F') add(0, H * .05, top - 2, 'F'); }
      else if (q.g === r.g && top - q.y > min) add(i, q.y + q.size * .4, top - 2, r.g);
    });
    const z = rows[rows.length - 1]; if (z.g === 'F' && H * .92 - z.y > .14 * H) add(rows.length, z.y + z.size * .5, H * .92, 'F');
    for (const c of cand) {
      const f = await this.ink(p, c.x0, c.y0, c.x1, c.y1); if (!f) continue;
      const near = reg.find((r) => (c.i === r.i || c.i === r.j + 1 || (c.i > r.i && c.i <= r.j)));
      const box = near || { i: c.i, j: c.i - 1, x0: f.x0, x1: f.x1, y0: f.y0, y1: f.y1 };
      if (near) { near.x0 = Math.min(near.x0, f.x0); near.x1 = Math.max(near.x1, f.x1); near.y0 = Math.min(near.y0, f.y0); near.y1 = Math.max(near.y1, f.y1); } else reg.push(box);
    }
    if (!reg.length) return rows;
    for (const r of reg) if (rows[r.i]?.g === 'F' && r.j >= r.i) { const a = rows[r.i - 1], b = rows[r.j + 1], top = a ? a.y + a.size * .5 : Math.max(H * .06, r.y0 - H * .1), bot = b ? b.y - b.size * 1.05 : Math.min(H * .93, r.y1 + H * .1);
      const f = await this.ink(p, W * .02, Math.min(top, r.y0), W * .98, Math.max(bot, r.y1)); if (f) { r.y0 = Math.max(top, Math.min(r.y0, f.y0)); r.y1 = Math.min(Math.max(bot, r.y1), Math.max(r.y1, f.y1)); r.x0 = Math.min(r.x0, f.x0); r.x1 = Math.max(r.x1, f.x1); } } // take in table borders
    reg.sort((a, b) => a.i - b.i || a.y0 - b.y0);
    const out = []; let i = 0;
    for (const r of reg) {
      while (i < r.i) out.push(rows[i++]);
      out.push({ fig: true, p: p.n, o: rows[Math.min(r.i, rows.length - 1)].o, x0: Math.max(0, r.x0), y0: Math.max(0, r.y0), x1: Math.min(W, r.x1), y1: Math.min(H, r.y1), rows: r.j >= r.i ? rows.slice(r.i, r.j + 1) : [] });
      i = Math.max(i, r.j + 1);
    }
    while (i < rows.length) out.push(rows[i++]);
    return out;
  }
  async ink(p, x0, y0, x1, y1, full) {
    if (full && !p.thumb) {
      // Cheap exact blank check: skip rendering if operator list has no paint/image ops; else render at 0.12x (~17x fewer pixels)
      const page = await this.pdf.getPage(p.n);
      const ops = await page.getOperatorList().catch(() => null);
      if (ops && this.lib?.OPS) {
        const O = this.lib.OPS, paint = new Set(Object.keys(O).filter((k) => /paint|fill|stroke|show/i.test(k)).map((k) => O[k])); // everything that can leave a mark, whatever its name
        if (!ops.fnArray.some((op) => paint.has(op))) return null;
      }
      const s0 = .12, v = page.getViewport({ scale: s0 }), c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(v.width)); c.height = Math.max(1, Math.ceil(v.height));
      const x = c.getContext('2d', { willReadFrequently: true });
      await page.render({ canvasContext: x, viewport: v }).promise;
      const { data, width, height } = x.getImageData(0, 0, c.width, c.height); c.width = c.height = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) > 50 && ++n > 4) return { fig: true, p: p.n, o: 0, x0: 0, y0: 0, x1: p.W, y1: p.H };
      // nothing seen this small: look again at full care below, a faint line must not be taken for a blank page
    }
    const s = .5;
    if (!p.thumb) {
      const page = await this.pdf.getPage(p.n), v = page.getViewport({ scale: s }), c = document.createElement('canvas');
      c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
      const x = c.getContext('2d', { willReadFrequently: true });
      await page.render({ canvasContext: x, viewport: v }).promise;
      p.thumb = x.getImageData(0, 0, c.width, c.height);
      c.width = c.height = 0; // free canvas bitmap right away
    }
    const { data, width, height } = p.thumb, X0 = Math.max(0, x0 * s | 0), X1 = Math.min(width, x1 * s | 0), Y0 = Math.max(0, y0 * s | 0), Y1 = Math.min(height, y1 * s | 0);
    let a = 1e9, b = 1e9, c = -1, d = -1, n = 0;
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = (y * width + x) * 4; if (Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) > 60) { n++; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } }
    if (full) return n > 20 ? { fig: true, p: p.n, o: 0, x0: 0, y0: 0, x1: p.W, y1: p.H } : null;
    if (n < 80 || d - b < 14 || c - a < 14) return null;
    return { fig: true, p: p.n, o: 0, x0: a / s - 4, y0: b / s - 4, x1: c / s + 6, y1: d / s + 6 };
  }
}
