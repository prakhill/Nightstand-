// Books that live inside Nightstand itself: articles, books out of a zip, and files opened on the website. Their notes are in the app and in the Drive copy.
const held = new Map(), MIME = { pdf: 'application/pdf', epub: 'application/epub+zip', txt: 'text/plain', md: 'text/plain' };
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const parts = (uri) => { const [sha, size, ...name] = uri.slice(6).split('/'); return { sha, size: +size, name: dec(name.join('/')) }; };
export const isLocal = (u) => /^local:/.test(u || '');
/** Takes in a file's content; its address is the content itself, so the same file taken twice is the same book. */
export async function hold(blob, name) {
  const buf = await blob.arrayBuffer(), sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join(''), uri = `local:${sha}/${buf.byteLength}/${encodeURIComponent(name)}`;
  held.set(uri, new Blob([buf], { type: MIME[name.split('.').pop().toLowerCase()] || blob.type })); return info(uri);
}
// folder: everything in it, folders inside folders too. Each file is read only when its turn comes.
export const pick = (folder) => new Promise((ok) => {
  const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (folder) i.webkitdirectory = true; else i.accept = '.pdf,.epub,.txt,.md,.zip,application/pdf,application/epub+zip,text/plain,application/zip'; i.style.display = 'none'; document.body.append(i);
  i.oncancel = () => { i.remove(); ok([]); };
  i.onchange = () => { const can = (f) => /\.(pdf|epub|txt|md|zip)$/i.test(f.name), l = [...i.files].filter((f) => (!folder || can(f)) && !/(^|\/)\./.test(f.webkitRelativePath || '')); i.remove(); ok(l.map((f) => ({ name: f.name, folder: (f.webkitRelativePath || '').split('/').at(-2) || '', root: (f.webkitRelativePath || '').split('/')[0] || '', size: f.size, load: async () => { if (!can(f)) throw { code: 'notbook' }; return f; } }))); };
  i.click();
});
export const info = async (uri) => { const { name, size } = parts(uri); return { uri, name, size, mod: 1, write: false, place: 'this device' }; };
export const read = async (uri) => { const b = held.get(uri); if (!b) throw { code: 'read' }; held.delete(uri); return { blob: b, sha: parts(uri).sha }; };
export const write = async () => { throw { code: 'readonly' }; };
export const list = async () => [];
