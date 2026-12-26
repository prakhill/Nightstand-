// Reads the words on scanned pages, on the device itself (Tesseract, English). Nothing is sent anywhere.
let W = null; const url = (f) => new URL('./ocr/' + f, import.meta.url).href;
const worker = () => W ||= (async () => { const T = (await import('./ocr/tesseract.js')).default; return T.createWorker('eng', 1, { workerPath: url('worker.js'), corePath: url('core.js'), langPath: url('').replace(/\/$/, ''), gzip: false, cacheMethod: 'none', workerBlobURL: false }); })().catch((e) => { W = null; throw e; });
export async function stop() { const w = W; W = null; try { await (await w)?.terminate(); } catch { /* already gone */ } }
// rows in the shape extract.js uses: text, baseline and where each word sits, in page points
export async function scan(page) {
  const v1 = page.getViewport({ scale: 1 }), sc = Math.min(3000 / Math.max(v1.width, v1.height), 200 / 72 * 612 / Math.min(612, v1.width)), v = page.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
  await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
  const { data } = await (await worker()).recognize(c, {}, { blocks: true, text: false }); c.width = c.height = 0; const rows = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
    const ws = l.words.filter((w) => w.text.trim() && w.confidence > 25); if (!ws.length) continue; const r = { t: '', map: [], g: 'F', font: 'scan' };
    for (const w of ws) { if (r.t) r.t += ' '; r.map.push([r.t.length, w.text.length, w.bbox.x0 / sc, (w.bbox.x1 - w.bbox.x0) / sc]); r.t += w.text; }
    const hs = ws.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, z) => a - z), h = hs[hs.length >> 1] / sc; r.size = Math.round(Math.max(4, h * 1.12) * 2) / 2; r.y = (l.baseline ? (l.baseline.y0 + l.baseline.y1) / 2 : l.bbox.y1) / sc; r.x0 = r.map[0][2]; const z = r.map[r.map.length - 1]; r.x1 = z[2] + z[3]; r.segs = [{ t: r.t, x0: r.x0, x1: r.x1, y: r.y, size: r.size }]; rows.push(r);
  }
  const mid = rows.map((r) => r.size).sort((a, b) => a - b)[rows.length >> 1]; for (const r of rows) if (Math.abs(r.size - mid) < mid * .22) r.size = mid; // the same print, measured a little differently
  return rows;
}
