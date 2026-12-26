// The website's way of opening a file from this device. A browser cannot write into it again, so its notes live in the app and in the Drive copy.
const held = new Map(), MIME = { pdf: 'application/pdf', epub: 'application/epub+zip', txt: 'text/plain', md: 'text/plain' };
const parts = (uri) => { const [sha, size, ...name] = uri.slice(6).split('/'); return { sha, size: +size, name: decodeURIComponent(name.join('/')) }; };
export const isLocal = (u) => /^local:/.test(u || '');
export const pick = () => new Promise((ok, no) => {
  const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.pdf,.epub,.txt,.md,application/pdf,application/epub+zip,text/plain'; i.style.display = 'none'; document.body.append(i);
  i.oncancel = () => { i.remove(); ok([]); };
  i.onchange = async () => {
    try { const out = []; for (const f of i.files) { // the address is the content itself, so the same file picked twice is the same book
      const buf = await f.arrayBuffer(), sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join(''), uri = `local:${sha}/${f.size}/${encodeURIComponent(f.name)}`;
      held.set(uri, new Blob([buf], { type: MIME[f.name.split('.').pop().toLowerCase()] || f.type })); out.push(await info(uri)); } ok(out); } catch { no({ code: 'read' }); } finally { i.remove(); }
  };
  i.click();
});
export const info = async (uri) => { const { name, size } = parts(uri); return { uri, name, size, mod: 1, write: false, place: 'this phone' }; };
export const read = async (uri) => { const b = held.get(uri); if (!b) throw { code: 'read' }; return { blob: b, sha: parts(uri).sha }; };
export const write = async () => { throw { code: 'readonly' }; };
export const list = async () => [];
