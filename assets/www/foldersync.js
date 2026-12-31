// Saved folders: lists everything inside them (subfolders too) and brings new books in by itself.
const KEY = 'ns-folder-autosync', SKIP = 'ns-folder-skip';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode or full */ } };

/** On unless the reader switched it off. */
export const isAutoSyncEnabled = () => get(KEY) !== 'no';
export const setAutoSyncEnabled = (on) => put(KEY, on ? 'yes' : 'no');

const isDrive = (File, uri) => File.isDrive ? File.isDrive(uri) : /^drive:/.test(uri || '');
const usable = (f) => !!f?.uri && f.kind !== 'no' && f.kind !== 'make' && f.kind !== 'folder';

/**
 * Every readable file under a folder, subfolders included, as a plain array (at most maxFiles).
 * maxDepth counts the levels of subfolders below the folder itself (Drive only; Android has its own limit).
 * A subfolder that cannot be read is left out and the array gets `partial = true`.
 * Only a failure on the folder itself throws, so the caller can say why.
 */
export async function listFolderRecursive(File, folderUri, { maxDepth = 5, maxFiles = 500, name = '' } = {}) {
  const out = [], uris = new Set();
  const add = (f, folder) => {
    if (!usable(f) || uris.has(f.uri) || out.length >= maxFiles) return;
    uris.add(f.uri); out.push(folder && !f.folder ? { ...f, folder } : f); // the folder's name helps to pick the shelf
  };
  if (!isDrive(File, folderUri) || !File.cloud?.browse) { for (const f of await File.list(folderUri) || []) add(f, ''); return out; }

  const root = folderUri.replace(/^drive:/, ''), seen = new Set([root]);
  let level = [{ id: root, name }];
  for (let depth = 0; level.length && out.length < maxFiles; depth++) {
    const next = [];
    const walk = async (dir) => {
      let page; const pages = new Set();
      do {
        const r = await File.cloud.browse({ view: 'mine', parent: dir.id, page });
        for (const f of r?.files || []) {
          if (f.kind !== 'folder') add(f, dir.name);
          else { const id = f.id || f.uri?.replace(/^drive:/, ''); if (id && depth < maxDepth && !seen.has(id)) { seen.add(id); next.push({ id, name: f.name || '' }); } }
        }
        page = r?.next; if (pages.has(page)) break; pages.add(page);
      } while (page && out.length < maxFiles);
    };
    for (let i = 0; i < level.length && out.length < maxFiles; i += 4) { // four folders at a time: quick, and gentle on Drive
      await Promise.all(level.slice(i, i + 4).map((d) => walk(d).catch((e) => { if (depth === 0) throw e; out.partial = true; })));
    }
    level = next;
  }
  return out;
}

const failedUris = new Set(); // could not be opened: not tried again until the app is reopened
/** Forget the failures of this visit, for a "try again" button. */
export const retryFailed = () => failedUris.clear();

// Ids never to bring in by themselves, kept across visits: removed books (the library forgets a removal after 400 days)
// and second copies of a book already here (they get no entry of their own, so they would be downloaded every time).
const skips = () => { try { const l = JSON.parse(get(SKIP)); return new Set(Array.isArray(l) ? l : []); } catch { return new Set(); } };
const TRANSIENT = new Set(['offline', 'auth', 'cancelled', 'full']);
let running = null;

/**
 * Looks through the saved folders and imports what is new, quietly. Resolves to { found, imported }; never throws.
 * found = new files seen, imported = books added. One run at a time: a second call gets the running one.
 * importMany(files, { quiet: true }) should resolve to { bad: [{ uri, code }], same: [uri] }; without it,
 * every file that did not become a book counts as failed for this visit.
 * maxImport = most files taken in one run, newest first; the next run carries on.
 */
export function watchedAutoSync(o) {
  return running ||= run(o).catch((e) => { console.warn('folder sync', e); return { found: 0, imported: 0 }; }).finally(() => { running = null; });
}

async function run({ File, S, folders, idFor, moved, importMany, place = null, onList = null, isBusy = () => false, toast = () => {}, maxImport = 50 }) {
  const none = { found: 0, imported: 0 };
  // before the library is loaded (or when it cannot be) everything would look new, even removed books
  if (S.booted === false || S.lost) return none;
  const offline = () => globalThis.navigator?.onLine === false;
  const all = [], seen = new Set();
  for (const d of (typeof folders === 'function' ? folders() : folders) || []) {
    if (isDrive(File, d.uri) && (offline() || !File.cloud?.connected?.())) continue;
    try { const l = await listFolderRecursive(File, d.uri, { maxFiles: 3000, name: d.name }); await onList?.(l, d); if (d.auto) for (const f of l) if (!seen.has(f.uri)) { seen.add(f.uri); all.push({ ...f, from: d }); } } catch { /* this folder next time */ }
  }
  if (!isAutoSyncEnabled()) return none;

  const skip = skips(), had = skip.size, mv = (typeof moved === 'function' ? moved() : moved) || {};
  const ids = (uri) => { const l = [idFor(uri)]; while (mv[l.at(-1)] && !l.includes(mv[l.at(-1)])) l.push(mv[l.at(-1)]); return l; }; // a book copied into Drive carries on under a new id
  const here = (f) => ids(f.uri).some((id) => S.books.has(id));
  const saveSkips = () => { if (skip.size !== had) put(SKIP, JSON.stringify([...skip])); };
  const fresh = all.filter((f) => {
    if (place && !(f.dir = place(f, f.from))) return false; // the folder was removed, perhaps while it was being read
    if (here(f)) return false;
    if (ids(f.uri).some((id) => S.gone.has('books/' + id))) { skip.add(idFor(f.uri)); return false; }
    // a zip has no entry of its own, so nobody can tell whether its books were removed: only imported by hand
    return !skip.has(idFor(f.uri)) && !failedUris.has(f.uri) && !/\.zip$/i.test(f.name || '');
  }).sort((a, b) => (b.mod || 0) - (a.mod || 0));
  saveSkips();
  if (!fresh.length || isBusy() || S.tight) return { found: fresh.length, imported: 0 };

  const batch = fresh.slice(0, maxImport); let r, threw = null;
  try { r = await importMany(batch, { quiet: true }); } catch (e) { threw = e || {}; }
  const imported = batch.filter(here).length;
  if (r?.bad || r?.same) {
    for (const b of r.bad || []) if (b?.uri && !TRANSIENT.has(b.code)) failedUris.add(b.uri);
    for (const uri of r.same || []) skip.add(idFor(uri));
    saveSkips();
  } else if (!S.tight && !offline() && !TRANSIENT.has(threw?.code)) for (const f of batch) if (!here(f)) failedUris.add(f.uri);
  if (imported) toast(`Added ${imported} new ${imported === 1 ? 'book' : 'books'} from your folders`);
  return { found: fresh.length, imported };
}
