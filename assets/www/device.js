// Files on this phone, Google Drive or OneDrive, through Android's own file access (MainActivity.java).
let n = 0; const wait = new Map();
window.__cb = (id, v) => { const p = wait.get(id); if (!p) return; wait.delete(id); v && v.err ? p[1]({ code: v.err }) : p[0](v); };
const ask = (f) => new Promise((ok, no) => { const id = 'c' + ++n; wait.set(id, [ok, no]); f(id); });
export const pick = (folder) => ask((c) => Native.pick(c, folder));
export const list = (tree) => ask((c) => Native.list(c, tree));
export const info = (uri) => ask((c) => Native.info(c, uri));
export async function read(uri) {
  const r = await fetch('/_file?u=' + encodeURIComponent(uri)).catch(() => null);
  if (!r?.ok) throw { code: r?.headers.get('X-Err') || 'read' };
  return { blob: new Blob([await r.arrayBuffer()], { type: 'application/pdf' }), sha: r.headers.get('X-Sha') };
}
export async function write(uri, blob, known) {
  const key = 'w' + Date.now() + Math.random(), STEP = 393216, a = new Uint8Array(await blob.arrayBuffer());
  for (let i = 0; i < a.length; i += STEP) { let s = ''; const p = a.subarray(i, i + STEP); for (let j = 0; j < p.length; j += 32768) s += String.fromCharCode(...p.subarray(j, j + 32768)); Native.part(key, btoa(s)); await 0; }
  return ask((c) => Native.write(c, key, uri, known));
}
export const why = (e) => ({ permission: 'Android no longer lets the app open this file. Open it again with the button below.', read: 'The file could not be read. If it is in Drive or OneDrive, check your internet connection.', readonly: 'This PDF is read-only for the app. Open it through “Open PDF” and choose it from its own folder.', signed: 'This PDF is digitally signed, and editing it would break the signature.', locked: 'This PDF is protected, so nothing can be written into it.' }[e?.code] || e?.code || e?.message || 'Something went wrong');
