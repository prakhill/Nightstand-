// Runs pdf-lib load/strip/annotate/save off the main thread so saving a 100 MB PDF never blocks reading or page turns.
importScripts('./pdf-lib.min.js');
const { PDFDocument, PDFName, PDFArray, PDFDict, PDFHexString } = self.PDFLib;
const MINE = 'NightstandMarks';

async function has(blob, re) {
  const STEP = 4 << 20;
  for (let i = 0; i < blob.size; i += STEP) {
    if (re.test(new TextDecoder('latin1').decode(await blob.slice(i, i + STEP + 64).arrayBuffer()))) return true;
  }
  return false;
}

self.onmessage = async (e) => {
  const { id, cmd, blob, annots, keep } = e.data;
  try {
    if (cmd === 'strip') {
      if (!await has(blob, /NightstandMarks/)) return self.postMessage({ id, ok: true, same: true, marks: null });
      const doc = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false });
      const k = PDFName.of(MINE), v = doc.catalog.lookup(k);
      let marks = null; try { marks = JSON.parse(v.decodeText()); } catch { marks = null; }
      doc.catalog.delete(k);
      for (const p of doc.getPages()) {
        const a = p.node.lookupMaybe(PDFName.of('Annots'), PDFArray); if (!a) continue;
        for (let i = a.size() - 1; i >= 0; i--) {
          const d = a.lookup(i);
          if (d instanceof PDFDict && String(d.lookup(PDFName.of('NM'))?.decodeText?.() || '').startsWith('ns-')) {
            const ap = d.lookup(PDFName.of('AP')), f = ap?.get?.(PDFName.of('N')), ref = a.get(i);
            if (f?.tag) doc.context.delete(f); if (ref?.tag) doc.context.delete(ref); a.remove(i);
          }
        }
      }
      const bytes = await doc.save({ useObjectStreams: false });
      return self.postMessage({ id, ok: true, bytes: bytes.buffer, marks }, [bytes.buffer]);
    }
    if (cmd === 'annotated') {
      if (await has(blob, /\/ByteRange\s*\[/)) return self.postMessage({ id, ok: false, code: 'signed' });
      let doc;
      try { doc = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false }); } catch { return self.postMessage({ id, ok: false, code: 'locked' }); }
      const c = doc.context; let num = 0;
      doc.catalog.set(PDFName.of(MINE), PDFHexString.fromText(JSON.stringify(keep)));
      for (const it of annots) {
        const dict = { ...it.dict };
        if (it.contents !== undefined) dict.Contents = PDFHexString.fromText(it.contents);
        const ap = c.register(c.stream(it.ops, { Type: 'XObject', Subtype: 'Form', BBox: it.box, Resources: { ExtGState: { G: it.gs } } }));
        doc.getPage(it.n - 1).node.addAnnot(c.register(c.obj({ Type: 'Annot', F: 4, Rect: it.box, AP: { N: ap }, T: PDFHexString.fromText('Nightstand'), NM: PDFHexString.fromText('ns-' + ++num), ...dict })));
      }
      const bytes = await doc.save({ useObjectStreams: false });
      return self.postMessage({ id, ok: true, bytes: bytes.buffer }, [bytes.buffer]);
    }
  } catch (err) {
    self.postMessage({ id, ok: false, message: err?.message || 'write failed' });
  }
};
