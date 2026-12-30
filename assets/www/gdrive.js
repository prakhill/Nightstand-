// Google Drive, straight from the device or browser. No server in between.
import { WEB_ID } from './config.js';
const app = !!(window.Native && Native.token), API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', FIELDS = 'id,name,size,mimeType,modifiedTime,md5Checksum,parents,capabilities/canEdit', FOLDER = 'application/vnd.google-apps.folder', G = 'application/vnd.google-apps.';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } };
const here = () => location.origin + location.pathname.replace(/index\.html$/, '');
let token = null;
const fCache = new Map(); // R4: cached Drive folder ids (cleared on sign-out or if deleted)
if (!app) { // back from Google's sign-in page, or a token kept from the last visit
  const h = new URLSearchParams(location.hash.slice(1)), state = sessionStorage.getItem('ns-state'); sessionStorage.removeItem('ns-state');
  const all = (s) => ['auth/drive ', 'auth/drive.appdata '].every((x) => (s + ' ').includes(x));
  if (h.has('access_token') && state && h.get('state') === state && !all(h.get('scope') || '')) setTimeout(() => window.__signedIn?.('boxes'), 1500);
  else if (h.has('access_token') && state && h.get('state') === state) { token = { t: h.get('access_token'), until: Date.now() + (+h.get('expires_in') - 120) * 1000 }; set('ns-token', JSON.stringify(token)); set('ns-linked', '1'); }
  else try { token = JSON.parse(get('ns-token')); } catch { token = null; }
  if (h.has('access_token') || h.has('error')) history.replaceState(null, '', location.pathname);
}
export const client = () => WEB_ID || get('ns-client') || '';
export const setClient = (v) => set('ns-client', v);
export const ready = () => app || !!client();
export const linked = () => app ? Native.linked() : get('ns-linked') === '1';
export const connected = () => app ? Native.linked() : !!(token && token.until > Date.now());
export function connect(quiet) {
  if (app) return Native.signIn();
  const state = crypto.randomUUID(); sessionStorage.setItem('ns-state', state); const q = { client_id: client(), redirect_uri: here(), response_type: 'token', scope: 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/drive.appdata', state, include_granted_scopes: 'true' };
  if (quiet) q.prompt = 'none'; const who = get('ns-who'); if (who) q.login_hint = who; location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(q));
}
export function disconnect() { fCache.clear(); if (app) Native.signOut(); token = null; for (const k of ['ns-token', 'ns-linked', 'ns-who']) set(k, null); }
export function clearFolders() { fCache.clear(); }
// website: a sign-in lasts an hour: renew it without a screen, once per visit, when the site opens
export function renew() { if (app || !ready() || !linked() || connected() || navigator.onLine === false || sessionStorage.getItem('ns-renew')) return false; sessionStorage.setItem('ns-renew', '1'); connect(true); return true; }
let askApp = null; export const bridge = (f) => { askApp = f; }; // android.js hands over its way of asking the app
async function key(fresh) { if (!app) { if (!connected()) throw { code: 'auth' }; return token.t; } if (fresh || !token || token.until < Date.now()) token = await askApp((c) => Native.token(c, !!fresh)); return token.t; }
/** Silent drive.appdata token for the Explain server; never touches the normal Drive token or linked flag. */
export async function aiToken() { if (!app) throw { code: 'unavailable' }; /* a browser holds the key to the whole Drive: that one never goes to our server */ const r = await askApp((c) => Native.aiToken(c)); return r.t; }
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(url, opt = {}, tries = 0) {
  if (navigator.onLine === false) throw { code: 'offline' };
  const t = await key(tries === 1 && opt.stale), r = await fetch(url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + t } }).catch(() => { throw { code: 'offline' }; });
  if (r.ok || r.status === 308) return r;
  if (r.status === 401) { if (app && !opt.stale) return call(url, { ...opt, stale: true }, 1); token = null; if (!app) set('ns-token', null); throw { code: 'auth' }; }
  const why = await r.text().catch(() => '');
  if (r.status === 429 || r.status >= 500 || /rateLimitExceeded|userRateLimit/i.test(why)) { if (tries < 4) { await nap(600 * 2 ** tries); return call(url, opt, Math.max(2, tries + 1)); } throw { code: 'offline' }; }
  if (/storageQuota/i.test(why)) throw { code: 'full' }; if (/exportSizeLimit/i.test(why)) throw { code: 'export' }; if (/accessNotConfigured|has not been used in project/i.test(why)) throw { code: 'api' };
  if (/insufficientPermissions|ACCESS_TOKEN_SCOPE/i.test(why)) throw { code: 'auth' };
  if (r.status === 403) throw { code: opt.method && opt.method !== 'GET' ? 'readonly' : 'read' }; throw { code: r.status === 404 ? 'gone' : 'read' };
}
const json = async (url, opt) => (await call(url, opt)).json();
const idOf = (uri) => encodeURIComponent(uri.replace(/^drive:/, ''));
// what the reader can do with a file: read it, read it after Drive turns it into a PDF, or nothing
const OFFICE = { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document', 'application/msword': 'document', 'application/rtf': 'document', 'text/rtf': 'document', 'application/vnd.oasis.opendocument.text': 'document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'presentation', 'application/vnd.ms-powerpoint': 'presentation', 'application/vnd.oasis.opendocument.presentation': 'presentation', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'spreadsheet', 'application/vnd.ms-excel': 'spreadsheet', 'application/vnd.oasis.opendocument.spreadsheet': 'spreadsheet' };
const READ = ['application/pdf', 'application/epub+zip', 'text/plain', 'text/markdown', 'text/x-markdown'], MAKE = [...['document', 'presentation', 'spreadsheet', 'drawing'].map((x) => G + x), ...Object.keys(OFFICE)];
const kindOf = (f) => f.mimeType === FOLDER ? 'folder' : READ.includes(f.mimeType) || /\.(pdf|epub|txt|md)$/i.test(f.name) ? 'read' : MAKE.includes(f.mimeType) ? 'make' : 'no';
const meta = (f) => ({ uri: 'drive:' + f.id, id: f.id, name: f.name, size: +f.size || 0, mod: Date.parse(f.modifiedTime) || 0, sha: f.md5Checksum, write: !!f.capabilities?.canEdit, place: 'Google Drive', kind: kindOf(f), mime: f.mimeType, parent: f.parents?.[0] });
const WIDE = { supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' };
const find = (q, pageToken, order = 'modifiedTime desc', size = '200') => json(`${API}?` + new URLSearchParams({ q, fields: `nextPageToken,files(${FIELDS})`, pageSize: size, ...(order ? { orderBy: order } : {}), ...WIDE, ...(pageToken ? { pageToken } : {}) }));
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
export async function who() { const w = get('ns-who'); if (w) return w; const e = (await json('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).user?.emailAddress || null; set('ns-who', e); return e; }
// one screen of Drive: a folder, everything shared with you, the newest files, or a search over all of Drive
export async function browse({ parent = 'root', view = 'my', q = '', page } = {}) {
  const w = q ? `(name contains '${esc(q)}' or fullText contains '${esc(q)}')` : view === 'shared' ? (parent === 'root' ? 'sharedWithMe = true' : `'${esc(parent)}' in parents`) : view === 'recent' ? `mimeType != '${FOLDER}'` : `'${esc(parent)}' in parents`;
  const r = await find(`${w} and trashed = false`, page, q ? null : view === 'recent' ? 'viewedByMeTime desc' : 'folder,name_natural', '100'); return { files: r.files.map(meta), next: r.nextPageToken };
}
// every readable file under a folder, subfolders included, asking for many folders at once
export async function list(uri) {
  let level = [uri.replace(/^drive:/, '')]; const out = [], seen = new Set(level);
  for (let depth = 0; level.length && depth < 7 && out.length < 3000; depth++) {
    const next = [];
    for (let i = 0; i < level.length; i += 25) { let page; do { const r = await find(`(${level.slice(i, i + 25).map((x) => `'${esc(x)}' in parents`).join(' or ')}) and trashed = false`, page); for (const f of r.files) if (f.mimeType === FOLDER) { if (!seen.has(f.id)) { seen.add(f.id); next.push(f.id); } } else if (kindOf(f) !== 'no') out.push(meta(f)); page = r.nextPageToken; } while (page); }
    level = next;
  }
  return out;
}
export const pick = async () => [];
export const info = async (uri) => meta(await json(`${API}/${idOf(uri)}?fields=${FIELDS}&supportsAllDrives=true`));
export async function read(uri) { const m = await info(uri), r = await call(`${API}/${idOf(uri)}?alt=media&supportsAllDrives=true&acknowledgeAbuse=false`); return { blob: await r.blob().catch(() => { throw { code: 'offline' }; }), sha: m.sha }; }
// sends bytes: small files in one go, bigger ones in pieces that carry on after a hiccup
async function send(method, url, head, blob, type, own) {
  const start = await call(`${url}${url.includes('?') ? '&' : '?'}uploadType=resumable${own ? '' : '&supportsAllDrives=true'}&fields=${FIELDS}`, { method, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': blob.size }, body: JSON.stringify(head || {}) });
  const to = start.headers.get('Location'); if (!to) throw { code: 'offline' }; const STEP = 8 * 1024 * 1024; let at = 0, slips = 0, ask = false;
  for (;;) {
    const end = Math.min(blob.size, at + STEP); let r;
    try { r = await call(to, ask ? { method: 'PUT', headers: { 'Content-Range': `bytes */${blob.size}` } } : { method: 'PUT', headers: { 'Content-Range': `bytes ${at}-${end - 1}/${blob.size}` }, body: blob.slice(at, end) }); ask = false; }
    catch (e) { if (e.code === 'gone') throw { code: 'offline' }; if (e.code !== 'offline' || ++slips > 4 || navigator.onLine === false) throw e; await nap(1000 * slips); ask = true; continue; } // then ask how much arrived
    if (r.status !== 308) return meta(await r.json());
    const got = r.headers.get('Range'); at = got ? +got.split('-')[1] + 1 : 0;
  }
}
export async function write(uri, blob, known) {
  const now = await info(uri); if (!now.write) throw { code: 'readonly' }; if (now.sha !== known) throw { code: 'changed' };
  return send('PATCH', `${UP}/${idOf(uri)}`, null, blob, blob.type || 'application/pdf');
}
/** Renames a file in Drive (metadata only), adding " (2)" if another file in the same folder already has that name. */
export async function rename(uri, newName) {
  const now = await info(uri); if (!now.write) throw { code: 'norename' };
  const ext = newName.match(/\.[^.]+$/)?.[0] || '', stem = ext ? newName.slice(0, -ext.length) : newName;
  let want = newName;
  if (now.parent) {
    const sibs = await find(`'${esc(now.parent)}' in parents and trashed = false`, null, null, '200').catch(() => ({ files: [] }));
    const used = new Set(sibs.files.filter((f) => f.id !== now.id).map((f) => f.name.toLowerCase()));
    for (let k = 2; used.has(want.toLowerCase()) && k < 50; k++) want = `${stem} (${k})${ext}`;
  }
  return meta(await json(`${API}/${idOf(uri)}?fields=${FIELDS}&supportsAllDrives=true`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: want }) }));
}
export const create = (name, blob, parent, extra = {}, own) => send('POST', UP, { name, ...(parent ? { parents: [parent] } : {}), ...extra }, blob, blob.type || 'application/pdf', own);
export async function copied(tag) { const r = await find(`appProperties has { key='nsCopy' and value='${esc(tag)}' } and trashed = false`); return r.files[0] ? meta(r.files[0]) : null; }
// the app's own folder in Drive, for copies it makes, with a folder in it for each shelf (cached; recovers if deleted)
const folder = async (name, parent) => {
  const ck = `${parent}:${name}`; if (fCache.has(ck)) return fCache.get(ck);
  const r = await find(`name = '${esc(name)}' and mimeType = '${FOLDER}' and '${parent}' in parents and trashed = false`, null, 'createdTime');
  const id = r.files[0] ? r.files[0].id : (await json(`${API}?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER, ...(parent === 'root' ? {} : { parents: [parent] }) }) })).id;
  fCache.set(ck, id); return id;
};
let making = Promise.resolve(); // one at a time, so two books never make the same folder twice
export function home(shelf, sub) { const p = making.then(async () => { let cur = await folder('Nightstand', 'root'); if (shelf) cur = await folder(shelf, cur); if (sub) cur = await folder(sub, cur); return cur; }); making = p.catch(() => {}); return p; }
// Docs, Word, slides, sheets: Drive makes a PDF, kept in the Nightstand folder so notes have somewhere to live. The original is never touched.
export async function made(f) { const r = await find(`appProperties has { key='nsFrom' and value='${esc(f.id)}' } and trashed = false`); const m = r.files[0] && meta(r.files[0]); return m ? { ...m, old: m.mod < f.mod } : null; }
export async function make(f) {
  let id = f.id, temp = null;
  try {
    if (OFFICE[f.mime]) { temp = id = (await json(`${API}/${idOf(f.id)}/copy?supportsAllDrives=true&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Nightstand is converting ' + f.name, mimeType: G + OFFICE[f.mime], parents: [await home()] }) })).id; }
    const pdf = new Blob([await (await call(`${API}/${idOf(id)}/export?mimeType=application/pdf`)).blob()], { type: 'application/pdf' });
    return await create(f.name.replace(/\.(docx?|pptx?|xlsx?|odt|odp|ods|rtf)$/i, '') + '.pdf', pdf, await home(), { appProperties: { nsFrom: f.id } });
  } finally { if (temp) await call(`${API}/${idOf(temp)}?supportsAllDrives=true`, { method: 'DELETE' }).catch(() => {}); }
}
// the daily copies: plain files in Nightstand / Backups, marked as ours
const backupQ = "appProperties has { key='nsBackup' and value='1' } and trashed = false";
export const backups = async () => (await find(backupQ)).files.map((f) => ({ id: f.id, name: f.name, size: +f.size || 0 }));
export const keep = async (name, blob) => { fCache.clear(); return create(name, blob, await home('Backups'), { appProperties: { nsBackup: '1' } }, true); }; // the folder is looked up anew each day: it may have been thrown away
// one small private file (Drive's hidden app folder) that carries the library between devices
export const shelf = {
  find: async () => (await json(`${API}?` + new URLSearchParams({ spaces: 'appDataFolder', q: "name = 'library.json'", fields: 'files(id,md5Checksum)', orderBy: 'createdTime' }))).files,
  read: async (id) => json(`${API}/${idOf(id)}?alt=media`),
  write: async (id, text) => { const b = new Blob([text], { type: 'application/json' }); return id ? send('PATCH', `${UP}/${idOf(id)}`, null, b, b.type, true) : create('library.json', b, 'appDataFolder', {}, true); },
  drop: (id) => call(`${API}/${idOf(id)}`, { method: 'DELETE' }),
};
