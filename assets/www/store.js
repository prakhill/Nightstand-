// Books and notes live in memory, mirrored to this device (IndexedDB). cloud.js carries them to other devices.
const later = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let idb = null;
const mem = { files: new Map(), docs: new Map() };
async function open() { // a few tries: right after an update or with little room the first one can fail
  for (let i = 1; i < 5; i++) try { const r = indexedDB.open('nightstand', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('docs'); }; idb = await later(r); return; } catch { idb = null; await new Promise((ok) => setTimeout(ok, 120 * i)); }
}
const io = async (s, mode, f) => later(f(idb.transaction(s, mode).objectStore(s)));
const put = async (s, k, v) => { if (idb) try { const r = await io(s, 'readwrite', (o) => o.put(v, k)); mem[s].delete(k); return r; } catch { if (v instanceof Blob) try { const r = await raw(s, k, v); mem[s].delete(k); return r; } catch { /* full after all */ } S.tight = true; /* device full: keep in memory */ } mem[s].set(k, v); };
const raw = async (s, k, v) => { const o = { bytes: await v.arrayBuffer(), type: v.type }; return io(s, 'readwrite', (x) => x.put(o, k)); }; // some Safaris refuse to store a file as such, but take its bytes
const get = async (s, k) => { if (mem[s].has(k)) return mem[s].get(k); if (idb) try { const v = await io(s, 'readonly', (o) => o.get(k)); return v?.bytes instanceof ArrayBuffer ? new Blob([v.bytes], { type: v.type }) : v; } catch { /* fall through */ } };
const drop = async (s, k) => { mem[s].delete(k); if (idb) try { await io(s, 'readwrite', (o) => o.delete(k)); } catch { /* ignore */ } };
const KEEP = 20;

export const S = {
  books: new Map(), marks: new Map(), gone: new Map(), booted: false, tight: false, lost: false, onchange() {}, onbooks() {}, ontouch() {},
  id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  getFile: (k) => get('files', k), putFile: (k, v) => put('files', k, v), dropFile: (k) => drop('files', k),
  /** Only what the quiet morning work needs: files, and the small lists to look at. Nothing is changed. */
  async peek() { await open(); if (idb) { const r = IDBKeyRange.bound('marks/cfg-', 'marks/cfg-\uffff'), [k, v] = await Promise.all([io('docs', 'readonly', (o) => o.getAllKeys(r)), io('docs', 'readonly', (o) => o.getAll(r))]); k.forEach((x, i) => { if (v[i]?.d) this.marks.set(x.slice(6), v[i].d); }); this.light = true; } },
  async boot() {
    await open();
    if (idb) try {
      // Load books, tombstones and tiny cfg marks first so the library renders before scanning thousands of highlights
      const rb = IDBKeyRange.bound('books/', 'books/\uffff'), rg = IDBKeyRange.bound('gone/', 'gone/\uffff'), rc = IDBKeyRange.bound('marks/cfg-', 'marks/cfg-\uffff'), rm = IDBKeyRange.bound('marks/', 'marks/\uffff');
      const [bk, bv, gk, gv, ck, cv] = await Promise.all([
        io('docs', 'readonly', (o) => o.getAllKeys(rb)), io('docs', 'readonly', (o) => o.getAll(rb)),
        io('docs', 'readonly', (o) => o.getAllKeys(rg)), io('docs', 'readonly', (o) => o.getAll(rg)),
        io('docs', 'readonly', (o) => o.getAllKeys(rc)), io('docs', 'readonly', (o) => o.getAll(rc)),
      ]);
      bk.forEach((k, i) => { const v = bv[i]; if (v?.d) this.books.set(k.slice(6), v.d); else drop('docs', k); });
      gk.forEach((k, i) => { const v = gv[i]; if (v) this.gone.set(k.slice(5), v.at); });
      ck.forEach((k, i) => { const v = cv[i]; if (v?.d) this.marks.set(k.slice(6), v.d); });
      this.onbooks();
      const [mk, mv] = await Promise.all([io('docs', 'readonly', (o) => o.getAllKeys(rm)), io('docs', 'readonly', (o) => o.getAll(rm))]);
      mk.forEach((k, i) => { const v = mv[i]; if (!v?.d) drop('docs', k); else if (!this.marks.has(k.slice(6))) this.marks.set(k.slice(6), v.d); });
    } catch { /* start empty */ }
    const old = Date.now() - 400 * 864e5; for (const [k, at] of this.gone) if (at < old) { this.gone.delete(k); drop('docs', 'gone/' + k); }
    this.lost = !idb; this.booted = true; this.onchange();
  },
  // keep: leave the change time as it is (the change was made on another device)
  async save(c, id, d, keep) { if (!keep || !d.updated) d.updated = Math.max(Date.now(), (this[c].get(id)?.updated || 0) + 1); /* also after a device whose clock runs ahead */ const k = c + '/' + id; this[c].set(id, d); if (this.gone.delete(k)) drop('docs', 'gone/' + k); if (!keep) this.ontouch(); await put('docs', k, { d }); },
  async remove(c, id, at) { const k = c + '/' + id; this[c]?.delete(id); this.gone.set(k, at || Date.now()); if (!at) this.ontouch(); await put('docs', 'gone/' + k, { at: at || Date.now() }); await drop('docs', k); },
  async purge(c, id) { this[c]?.delete(id); await drop('docs', c + '/' + id); }, // gone from this device only, not a deletion to pass on
  async file(id) { const f = await this.getFile(id); if (f) return f; throw new Error('This book is no longer on this device. Open it again with the Import button.'); },
  marksOf(b, t) { return [...this.marks].filter(([, m]) => m.book === b && (!t || m.t === t)).map(([id, m]) => ({ id, ...m })).sort((x, y) => x.p - y.p || (x.o || 0) - (y.o || 0)); },
  // the notes as they stood at each save, so an earlier state can be put back
  async backup(id, list) { const l = await get('files', 'baks:' + id) || [], z = l[l.length - 1]; if (z && JSON.stringify(z.list) === JSON.stringify(list)) return; l.push({ at: Date.now(), list }); await put('files', 'baks:' + id, l.slice(-KEEP)); },
  backups: async (id) => await get('files', 'baks:' + id) || [],
  async forget(id) { for (const k of ['baks:', 'cover:', 'ocr:', 'mind:', 'text:', '']) await drop('files', k + id); },
  async removeBook(id) { for (const m of this.marksOf(id)) await this.purge('marks', m.id); await this.remove0('books', id); await this.forget(id); },
};
