// Website: talks to Google Drive straight from the browser. No server and no Claude in between.
import { CLIENT_ID } from './config.js';
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', FIELDS = 'id,name,size,modifiedTime,md5Checksum,capabilities/canEdit', FOLDER = 'application/vnd.google-apps.folder';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } };
const here = () => location.origin + location.pathname.replace(/index\.html$/, '');
let token = null;
{ // back from Google's sign-in page, or a token kept from the last visit
  const h = new URLSearchParams(location.hash.slice(1)), state = sessionStorage.getItem('ns-state'); sessionStorage.removeItem('ns-state');
  if (h.has('access_token') && state && h.get('state') === state) { token = { t: h.get('access_token'), until: Date.now() + (+h.get('expires_in') - 120) * 1000 }; set('ns-token', JSON.stringify(token)); set('ns-linked', '1'); }
  else try { token = JSON.parse(get('ns-token')); } catch { token = null; }
  if (h.has('access_token') || h.has('error')) history.replaceState(null, '', location.pathname);
}
export const ready = () => !!CLIENT_ID;
export const connected = () => !!(token && token.until > Date.now());
export const linked = () => get('ns-linked') === '1';
export function connect(quiet) {
  const state = crypto.randomUUID(); sessionStorage.setItem('ns-state', state); const q = { client_id: CLIENT_ID, redirect_uri: here(), response_type: 'token', scope: 'https://www.googleapis.com/auth/drive', state, include_granted_scopes: 'true' };
  if (quiet) q.prompt = 'none'; const who = get('ns-who'); if (who) q.login_hint = who; location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(q));
}
// a sign-in lasts an hour: renew it without a screen, once per visit, when the site opens
export function renew() { if (!ready() || !linked() || connected() || navigator.onLine === false || sessionStorage.getItem('ns-renew')) return false; sessionStorage.setItem('ns-renew', '1'); connect(true); return true; }
async function call(url, opt = {}) {
  if (navigator.onLine === false) throw { code: 'offline' }; if (!connected()) throw { code: 'auth' };
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + token.t } }).catch(() => { throw { code: 'offline' }; });
  if (r.status === 401) { token = null; set('ns-token', null); throw { code: 'auth' }; } if (r.status === 403) throw { code: opt.method ? 'readonly' : 'read' }; if (!r.ok) throw { code: 'read' }; return r;
}
const idOf = (uri) => encodeURIComponent(uri.replace(/^drive:/, '')), meta = (f) => ({ uri: 'drive:' + f.id, name: f.name, size: +f.size || 0, mod: Date.parse(f.modifiedTime) || 0, sha: f.md5Checksum, write: !!f.capabilities?.canEdit, place: 'Google Drive' });
export async function who() { if (get('ns-who')) return; const r = await call('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)'); set('ns-who', (await r.json()).user?.emailAddress || null); }
const find = async (q, pageToken, order = 'modifiedTime desc') => (await call(`${API}?` + new URLSearchParams({ q, fields: `nextPageToken,files(${FIELDS},mimeType,parents)`, pageSize: '200', orderBy: order, supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(pageToken ? { pageToken } : {}) }))).json();
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
export async function folders({ parent = 'root', q } = {}) { const r = await find(`${q ? `name contains '${esc(q)}'` : `'${esc(parent)}' in parents`} and mimeType = '${FOLDER}' and trashed = false`, null, 'name'); return r.files.map((f) => ({ uri: 'drive:' + f.id, id: f.id, name: f.name })); }
// every PDF under a folder, subfolders included, asking for many folders at once
export async function list(uri) {
  let level = [uri.replace(/^drive:/, '')]; const out = [], seen = new Set(level);
  for (let depth = 0; level.length && depth < 7 && out.length < 3000; depth++) {
    const next = [];
    for (let i = 0; i < level.length; i += 25) { let page; do { const r = await find(`(${level.slice(i, i + 25).map((x) => `'${esc(x)}' in parents`).join(' or ')}) and (mimeType = 'application/pdf' or mimeType = '${FOLDER}') and trashed = false`, page); for (const f of r.files) if (f.mimeType === FOLDER) { if (!seen.has(f.id)) { seen.add(f.id); next.push(f.id); } } else out.push(meta(f)); page = r.nextPageToken; } while (page); }
    level = next;
  }
  return out;
}
export const pick = async () => [];
export const info = async (uri) => meta(await (await call(`${API}/${idOf(uri)}?fields=${FIELDS}&supportsAllDrives=true`)).json());
export async function read(uri) { const m = await info(uri), r = await call(`${API}/${idOf(uri)}?alt=media&supportsAllDrives=true`); return { blob: new Blob([await r.arrayBuffer()], { type: 'application/pdf' }), sha: m.sha }; }
export async function write(uri, blob, known) {
  const now = await info(uri); if (!now.write) throw { code: 'readonly' }; if (now.sha !== known) throw { code: 'changed' };
  return meta(await (await call(`${UP}/${idOf(uri)}?uploadType=media&supportsAllDrives=true&fields=${FIELDS}`, { method: 'PATCH', headers: { 'Content-Type': 'application/pdf' }, body: blob })).json());
}
