// Writes highlights, notes and pen strokes into a copy of the PDF as standard annotations other PDF apps can read.
// Heavy pdf-lib load/save runs in pdfwrite.worker.js so saving a 100 MB PDF never blocks the main thread.
import { along } from './extract.js';
const UL = { y: [.85, .66, 0], b: [.18, .47, .77], g: [.3, .6, .19], r: [.82, .22, .17] }, HL = { y: [.95, .83, .36], b: [.56, .76, .93], g: [.65, .84, .54], r: [.95, .63, .6] }, INK = { ink: [.1, .1, .1], red: [.82, .22, .17], blue: [.18, .47, .77], yellow: [.94, .77, .1], green: [.35, .66, .24] };
let W = null, wT = 0, wSeq = 0; const wWait = new Map();
function workerCall(msg) {
  if (typeof Worker === 'undefined') return Promise.reject(new Error('no worker'));
  if (!W) {
    W = new Worker(new URL('./pdfwrite.worker.js', import.meta.url));
    W.onmessage = (e) => {
      const { id, ok, code, message, ...rest } = e.data, p = wWait.get(id); if (!p) return; wWait.delete(id);
      clearTimeout(wT); if (!wWait.size) wT = setTimeout(() => { if (!wWait.size) { W?.terminate(); W = null; } }, 8000); // a big PDF's memory goes back to the device
      ok ? p[0](rest) : p[1](code ? { code } : new Error(message || 'write failed'));
    };
    W.onerror = () => { for (const [, [, no]] of wWait) no(new Error('worker failed')); wWait.clear(); W?.terminate(); W = null; };
  }
  return new Promise((ok, no) => { const id = ++wSeq; wWait.set(id, [ok, no]); W.postMessage({ id, ...msg }); });
}
let L = null;
const load = () => L ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('./pdf-lib.min.js', import.meta.url).href; s.onload = () => ok(window.PDFLib); s.onerror = () => { L = null; no(new Error('writer did not load')); }; document.head.append(s); });
// boxes (in page points, top-left origin) that a highlight covers on page n
export function rects(raw, m) {
  const n = raw.n, a = m.p < n ? 0 : m.o, z = m.p2 > n ? 1e9 : m.o2, out = [];
  for (const r of raw.rows) { const xs = []; for (const [i, l, x, w] of r.map) { const s = Math.max(a, r.o + i), e = Math.min(z, r.o + i + l); if (e > s) { const t = raw.text.slice(r.o + i, r.o + i + l); xs.push(x + along(t, s - r.o - i) * w, x + along(t, e - r.o - i) * w); } } if (xs.length) { const x0 = Math.min(...xs); out.push([x0, r.y - r.size * .85, Math.max(...xs) - x0, r.size * 1.15]); } }
  return out;
}
const mine = 'NightstandMarks';
// looks through the bytes a few MB at a time, so a big PDF is never turned into one huge string
const has = async (b, re) => { const STEP = 4 << 20; for (let i = 0; i < b.size; i += STEP) if (re.test(new TextDecoder('latin1').decode(await b.slice(i, i + STEP + 64).arrayBuffer()))) return true; return false; };
// takes this app's marks out of a PDF: returns the clean file plus the marks saved inside it
export async function strip(blob) {
  try {
    const r = await workerCall({ cmd: 'strip', blob });
    return { blob: r.same ? blob : new Blob([r.bytes], { type: 'application/pdf' }), marks: r.marks };
  } catch (e) { if (e?.code) throw e; }
  if (!await has(blob, /NightstandMarks/)) return { blob, marks: null };
  const { PDFDocument, PDFName, PDFArray, PDFDict } = await load(), doc = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false }), k = PDFName.of(mine), v = doc.catalog.lookup(k);
  let marks = null; try { marks = JSON.parse(v.decodeText()); } catch { marks = null; } doc.catalog.delete(k);
  for (const p of doc.getPages()) { const a = p.node.lookupMaybe(PDFName.of('Annots'), PDFArray); if (!a) continue; for (let i = a.size() - 1; i >= 0; i--) { const d = a.lookup(i); if (d instanceof PDFDict && String(d.lookup(PDFName.of('NM'))?.decodeText?.() || '').startsWith('ns-')) { const ap = d.lookup(PDFName.of('AP')), f = ap?.get?.(PDFName.of('N')), ref = a.get(i); if (f?.tag) doc.context.delete(f); if (ref?.tag) doc.context.delete(ref); a.remove(i); } } }
  return { blob: new Blob([await doc.save({ useObjectStreams: false })], { type: 'application/pdf' }), marks };
}
export async function annotated(blob, pdf, x, marks, keep) {
  const f = (v) => +v.toFixed(2), annots = [];
  for (const m of marks) {
    for (let n = m.p; n <= (m.t === 'hl' ? m.p2 : m.p); n++) {
      const vp = (await pdf.getPage(n)).getViewport({ scale: 1 }), P = (a, b) => vp.convertToPdfPoint(a, b).map(f);
      if (m.t === 'hl') {
        const q = []; let ops = '', all = []; const col = (m.u ? UL : HL)[m.c] || HL.y;
        for (const [a, b, w, h] of rects(await x.raw(n), m)) { const t = [P(a, b), P(a + w, b), P(a, b + h), P(a + w, b + h)]; q.push(...t.flat()); all.push(...t); ops += m.u ? `${t[2].join(' ')} m ${t[3].join(' ')} l S\n` : `${t[0].join(' ')} m ${t[1].join(' ')} l ${t[3].join(' ')} l ${t[2].join(' ')} l h f\n`; }
        if (!all.length) continue; const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
        // Google Drive makes a comment of every annotation called Highlight and paints them all the same pale yellow. Called Squiggly, with the coloured bar as its picture, it shows as it should, there and everywhere else
        annots.push({ n, dict: { Subtype: m.u ? 'Underline' : 'Squiggly', QuadPoints: q, C: col }, ops: `/G gs ${col.join(' ')} rg ${col.join(' ')} RG 1.4 w\n${ops}`, box: [Math.min(...xs), Math.min(...ys) - 1, Math.max(...xs), Math.max(...ys)], gs: { BM: 'Multiply' } });
        if (m.n && n === m.p) annots.push({ ...annots.at(-1), dict: { Subtype: 'Highlight', QuadPoints: q, C: col }, contents: m.n, ops: '' }); // the words you wrote about it: here a comment is just right, without a second coat of colour
      } else if (m.t === 'note') {
        const [a, b] = P(vp.width - 30, 14), [d, e] = P(vp.width - 12, 32), box = [Math.min(a, d), Math.min(b, e), Math.max(a, d), Math.max(b, e)];
        annots.push({ n, dict: { Subtype: 'Text', Name: 'Note', C: HL.y }, contents: m.n || '', ops: `/G gs ${HL.y.join(' ')} rg .3 G ${box[0]} ${box[1]} 18 18 re B`, box, gs: { CA: 1 } });
      } else for (const s of m.s || []) {
        const pts = []; for (let i = 0; i < s.d.length; i += 2) pts.push(P(s.d[i] / 10, s.d[i + 1] / 10)); if (pts.length === 1) pts.push([pts[0][0] + .1, pts[0][1]]);
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), w = s.w, col = INK[s.c] || INK.ink;
        annots.push({ n, dict: { Subtype: 'Ink', InkList: [pts.flat()], C: col, BS: { W: w }, CA: s.t === 'mk' ? .38 : 1 }, ops: `/G gs ${col.join(' ')} RG ${w} w 1 J 1 j\n` + pts.map((p, i) => p.join(' ') + (i ? ' l' : ' m')).join('\n') + '\nS', box: [Math.min(...xs) - w, Math.min(...ys) - w, Math.max(...xs) + w, Math.max(...ys) + w].map(f), gs: { CA: s.t === 'mk' ? .38 : 1, ...(s.t === 'mk' ? { BM: 'Multiply' } : {}) } });
      }
    }
  }
  try {
    const r = await workerCall({ cmd: 'annotated', blob, annots, keep });
    return new Blob([r.bytes], { type: 'application/pdf' });
  } catch (e) { if (e?.code) throw e; }
  // Fallback on main thread if Worker is unavailable
  if (await has(blob, /\/ByteRange\s*\[/)) throw { code: 'signed' };
  const { PDFDocument, PDFName, PDFHexString } = await load(), doc = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false }).catch(() => { throw { code: 'locked' }; }), c = doc.context; let num = 0; doc.catalog.set(PDFName.of(mine), PDFHexString.fromText(JSON.stringify(keep)));
  for (const it of annots) {
    const dict = { ...it.dict }; if (it.contents !== undefined) dict.Contents = PDFHexString.fromText(it.contents);
    const ap = c.register(c.stream(it.ops, { Type: 'XObject', Subtype: 'Form', BBox: it.box, Resources: { ExtGState: { G: it.gs } } }));
    doc.getPage(it.n - 1).node.addAnnot(c.register(c.obj({ Type: 'Annot', F: 4, Rect: it.box, AP: { N: ap }, T: PDFHexString.fromText('Nightstand'), NM: PDFHexString.fromText('ns-' + ++num), ...dict })));
  }
  return new Blob([await doc.save({ useObjectStreams: false })], { type: 'application/pdf' });
}
