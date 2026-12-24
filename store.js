// Books and notes live in memory, mirrored to this device (IndexedDB) and to the private cloud store.
const later = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let idb = null;
const mem = { files: new Map(), docs: new Map() };
async function open() {
  try { const r = indexedDB.open('nightstand', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('docs'); }; idb = await later(r); } catch { idb = null; }
}
const io = async (s, mode, f) => later(f(idb.transaction(s, mode).objectStore(s)));
const put = async (s, k, v) => { if (idb) try { return await io(s, 'readwrite', (o) => o.put(v, k)); } catch { /* device full: keep in memory */ } mem[s].set(k, v); };
const get = async (s, k) => { if (idb) try { const v = await io(s, 'readonly', (o) => o.get(k)); if (v) return v; } catch { /* fall through */ } return mem[s].get(k); };
const drop = async (s, k) => { mem[s].delete(k); if (idb) try { await io(s, 'readwrite', (o) => o.delete(k)); } catch { /* ignore */ } };

export const S = {
  books: new Map(), marks: new Map(), dirty: new Map(), state: 'connecting', onchange() {}, assets: null, col: null, uploading: new Set(),
  id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  getFile: (k) => get('files', k), putFile: (k, v) => put('files', k, v), dropFile: (k) => drop('files', k),

  async boot() {
    await open();
    if (idb) try {
      const [keys, vals] = await Promise.all([io('docs', 'readonly', (o) => o.getAllKeys()), io('docs', 'readonly', (o) => o.getAll())]);
      keys.forEach((k, i) => { const [c, id] = k.split('/'), v = vals[i]; if (v.d) this[c].set(id, v.d); if (v.dirty) this.dirty.set(k, true); });
    } catch { /* start empty */ }
    this.onchange();
    this.connect().catch(() => { this.state = 'local'; this.onchange(); });
  },
  async connect() {
    const use = (n) => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
    const [db, user, assets] = await Promise.all([use('db'), use('user'), use('assets')]);
    const uid = user && await user.id(); this.assets = assets;
    if (!db || !uid) { this.state = 'local'; this.onchange(); return; }
    this.col = (c) => db.collection(`data/users/${uid}/lists/${c}`);
    const t = setTimeout(() => { this.state = 'offline'; this.onchange(); }, 10000);
    const ready = new Set();
    for (const c of ['books', 'marks']) this.col(c).onSnapshot((snap) => {
      const sure = !snap.metadata.fromCache, ids = new Set();
      for (const s of snap.docs) {
        ids.add(s.id); const d = s.data(), k = c + '/' + s.id;
        if (this.dirty.has(k)) continue; // unsent local change wins
        const old = this[c].get(s.id); if (old && (old.updated || 0) > (d.updated || 0)) continue;
        this[c].set(s.id, JSON.parse(JSON.stringify(d))); put('docs', k, { d });
      }
      if (sure) {
        for (const id of [...this[c].keys()]) if (!ids.has(id) && !this.dirty.has(c + '/' + id)) { this[c].delete(id); drop('docs', c + '/' + id); if (c === 'books') drop('files', id); }
        ready.add(c); if (ready.size === 2) { clearTimeout(t); this.state = 'synced'; this.flush(); }
      }
      this.onchange(c);
    }, () => { clearTimeout(t); this.state = 'offline'; this.onchange(); });
  },
  async save(c, id, d) { d.updated = Date.now(); this[c].set(id, d); const k = c + '/' + id; this.dirty.set(k, true); await put('docs', k, { d, dirty: 1 }); this.push(k); },
  async remove(c, id) { this[c].delete(id); const k = c + '/' + id; this.dirty.set(k, true); await put('docs', k, { dirty: 1 }); this.push(k); },
  busy: new Set(),
  async push(k) {
    if (!this.col || this.busy.has(k)) return; this.busy.add(k);
    const [c, id] = k.split('/'), d = this[c].get(id), stamp = d?.updated;
    try {
      const ref = this.col(c).doc(id); d ? await ref.set(JSON.parse(JSON.stringify(d))) : await ref.delete();
      this.busy.delete(k);
      if (this[c].get(id)?.updated !== stamp) return this.push(k);
      this.dirty.delete(k); d ? await put('docs', k, { d }) : await drop('docs', k);
      if (this.state === 'offline') { this.state = 'synced'; this.onchange(); }
    } catch (e) { this.busy.delete(k); this.state = e?.code === 'quota_exceeded' ? 'full' : 'offline'; this.onchange(); }
  },
  flush() {
    for (const k of [...this.dirty.keys()]) this.push(k);
    for (const [id, b] of this.books) if (!b.asset && !b.noCloud && !b.drive) this.upload(id);
  },
  async upload(id) {
    if (!this.assets || this.uploading.has(id)) return; const f = await this.getFile(id), b = this.books.get(id); if (!f || !b) return;
    if (f.size > 32 * 1024 * 1024) { b.noCloud = 'Over 32 MB: file stays on this device'; await this.save('books', id, b); this.onchange('books'); return; }
    this.uploading.add(id); this.onchange('books');
    try { const r = await this.assets.upload(f, { type: 'application/pdf' }); const n = this.books.get(id); if (n) { n.asset = r.id; delete n.err; await this.save('books', id, n); } else await this.assets.delete(r.id); }
    catch (e) { const n = this.books.get(id); if (n) n.err = e?.code === 'quota_or_state' ? 'Cloud storage is full' : e?.code === 'unsupported_type' ? e.message : 'Upload failed'; }
    this.uploading.delete(id); this.onchange('books');
  },
  async file(id) {
    let f = await this.getFile(id); if (f) return f;
    const b = this.books.get(id);
    if (!b?.asset) throw new Error('This PDF is no longer on the phone. Open it again with Open PDF.');
    const r = await fetch('/_blob/' + b.asset); if (!r.ok) throw new Error('Could not download this PDF. Check your connection and try again.');
    f = new Blob([await r.arrayBuffer()], { type: 'application/pdf' }); await this.putFile(id, f); return f;
  },
  marksOf(b, t) { return [...this.marks].filter(([, m]) => m.book === b && (!t || m.t === t)).map(([id, m]) => ({ id, ...m })).sort((x, y) => x.p - y.p || (x.o || 0) - (y.o || 0)); },
  async removeBook(id) {
    const b = this.books.get(id); for (const m of this.marksOf(id)) await this.remove('marks', m.id);
    await this.remove('books', id); await drop('files', id); await drop('files', 'cover:' + id);
    if (b?.asset && this.assets) this.assets.delete(b.asset).catch(() => {});
  },
};
