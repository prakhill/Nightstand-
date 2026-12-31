// Android: files on this device, Google Drive or OneDrive, through Android's own file access (MainActivity.java).
let n = 0; const wait = new Map();
window.__cb = (id, v) => { const p = wait.get(id); if (!p) return; wait.delete(id); v && v.err ? p[1]({ code: v.err }) : p[0](v); };
const ask = (f) => new Promise((ok, no) => { const id = 'c' + ++n; wait.set(id, [ok, no]); f(id); });
export const ask2 = ask;
const pick = (folder) => ask((c) => Native.pick(c, folder));
const list = (tree) => ask((c) => Native.list(c, tree));
const info = (uri) => ask((c) => Native.info(c, uri));
const rename = (uri, name) => ask((c) => Native.rename(c, uri, name));
async function read(uri) {
  const r = await fetch('/_file?u=' + encodeURIComponent(uri)).catch(() => null);
  if (!r?.ok) throw { code: r?.headers.get('X-Err') || 'read' };
  return { blob: new Blob([await r.arrayBuffer()], { type: r.headers.get('Content-Type') || '' }), sha: r.headers.get('X-Sha') };
}
// Uses the browser's native base64 encoder in 1.5 MB chunks instead of a JS char-by-char loop.
const toB64 = (chunk) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no({ code: 'read' }); r.readAsDataURL(chunk); });
async function write(uri, blob, known) {
  const key = 'w' + Date.now() + Math.random(), STEP = 1572864;
  for (let i = 0; i < blob.size; i += STEP) { Native.part(key, await toB64(blob.slice(i, i + STEP))); }
  return ask((c) => Native.write(c, key, uri, known));
}
/** Hands a file to Android in pieces; the key says which one it is. */
export async function toNative(blob) { const key = 'x' + Date.now() + Math.random(), STEP = 1572864; for (let i = 0; i < blob.size; i += STEP) Native.part(key, await toB64(blob.slice(i, i + STEP))); return key; }
export const android = { pick, list, info, read, write, rename };
