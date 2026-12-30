// EPUB and plain text books, shaped like the PDF extractor: numbered pages, sections of blocks, searchable text.
const PAGE = 1800, SEC = 24, EOCD = 0x06054b50, CEN = 0x02014b50, LOC = 0x04034b50, NOTE = 'META-INF/nightstand.json';
export async function kind(blob) { const h = new Uint8Array(await blob.slice(0, 1024).arrayBuffer()), t = new TextDecoder('latin1').decode(h); return t.includes('%PDF') ? 'pdf' : t.startsWith('PK') ? 'epub' : h.includes(0) && !(h[0] === 0xff && h[1] === 0xfe) && !(h[0] === 0xfe && h[1] === 0xff) ? 'other' : 'text'; }

/* ---- zip ---- */
export async function unzip(blob) {
  const tail = new DataView(await blob.slice(Math.max(0, blob.size - 66000)).arrayBuffer()); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== EOCD) e--; if (e < 0) throw { code: 'notbook' };
  const n = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true), d = new DataView(await blob.slice(at, at + size).arrayBuffer()), out = new Map(); let p = 0;
  if (at === 0xffffffff) throw { code: 'notbook' };
  for (let i = 0; i < n && p + 46 <= d.byteLength && d.getUint32(p, true) === CEN; i++) {
    const nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), len = 46 + nl + xl + cl, raw = new Uint8Array(d.buffer, p, len), name = new TextDecoder().decode(raw.subarray(46, 46 + nl));
    out.set(name, { name, raw, nm: raw.slice(46, 46 + nl), flag: d.getUint16(p + 8, true), how: d.getUint16(p + 10, true), packed: d.getUint32(p + 20, true), size: d.getUint32(p + 24, true), at: d.getUint32(p + 42, true) }); p += len;
  }
  const start = async (f) => { const h = new DataView(await blob.slice(f.at, f.at + 30).arrayBuffer()); if (h.getUint32(0, true) !== LOC) throw { code: 'notbook' }; return f.at + 30 + h.getUint16(26, true) + h.getUint16(28, true); };
  const bytes = async (name) => { const f = out.get(name); if (!f) return null; if (f.flag & 1) throw { code: 'drm' }; const s = await start(f), b = blob.slice(s, s + f.packed); return f.how ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : b; };
  return { files: out, bytes, start, text: async (name) => { const b = await bytes(name); return b && b.text(); } };
}
let T = null; const crc = (a) => { T ||= Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; }); let c = ~0; for (const b of a) c = T[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
// a copy of the book with the notes stored in one extra file; every other file is carried over byte for byte
export async function withNotes(blob, keep) {
  const z = await unzip(blob), parts = [], dir = []; let at = 0;
  for (const f of z.files.values()) {
    if (f.name === NOTE) continue; const s = await z.start(f), nm = f.nm, h = new DataView(new ArrayBuffer(30)), c = new DataView(f.raw.buffer.slice(f.raw.byteOffset, f.raw.byteOffset + f.raw.byteLength));
    const src = new DataView(await blob.slice(f.at, f.at + 30).arrayBuffer()); for (let i = 0; i < 26; i += 2) h.setUint16(i, src.getUint16(i, true), true);
    const fl = f.flag & ~8; h.setUint16(6, fl, true); c.setUint16(8, fl, true); h.setUint32(14, c.getUint32(16, true), true); h.setUint32(18, f.packed, true); h.setUint32(22, f.size, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true); // sizes up front, no trailing record
    c.setUint32(42, at, true); parts.push(h.buffer, nm, blob.slice(s, s + f.packed)); dir.push(c.buffer); at += 30 + nm.length + f.packed;
  }
  const nm = new TextEncoder().encode(NOTE), body = new TextEncoder().encode(JSON.stringify(keep)), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(body);
  h.setUint32(0, LOC, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, sum, true); h.setUint32(18, body.length, true); h.setUint32(22, body.length, true); h.setUint16(26, nm.length, true);
  c.setUint32(0, CEN, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true); c.setUint32(16, sum, true); c.setUint32(20, body.length, true); c.setUint32(24, body.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, at, true);
  parts.push(h.buffer, nm, body); dir.push(c.buffer, nm); at += 30 + nm.length + body.length; const size = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)), n = [...z.files.keys()].filter((k) => k !== NOTE).length + 1;
  e.setUint32(0, EOCD, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...parts, ...dir, e.buffer], { type: 'application/epub+zip' });
}
/** Makes a zip, nothing squeezed: [[name, text or bytes], ...] */
export function zip(files) {
  const parts = [], dir = []; let at = 0, size = 0; const E = new TextEncoder();
  for (const [name, data] of files) {
    const nm = E.encode(name), b = typeof data === 'string' ? E.encode(data) : data, sum = crc(b), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, LOC, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, sum, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, nm.length, true);
    c.setUint32(0, CEN, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true); c.setUint32(16, sum, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, at, true);
    parts.push(h.buffer, nm, b); dir.push(c.buffer, nm); at += 30 + nm.length + b.length; size += 46 + nm.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, EOCD, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...parts, ...dir, e.buffer], { type: 'application/epub+zip' });
}
/** The books inside a zip, each unpacked only when its turn comes. Null when the zip is itself a book. */
export async function booksIn(blob) {
  const z = await unzip(blob); if (z.files.has('META-INF/container.xml')) return null; const MAX = 1e8;
  return [...z.files.values()].filter((f) => !/(^|\/)(__MACOSX\/|\.)/.test(f.name) && /\.(pdf|epub|txt|md|zip)$/i.test(f.name)).slice(0, 2000).map((f) => ({ name: f.name.split('/').pop(), folder: f.name.split('/').at(-2) || '', size: f.size, load: async () => {
    if (f.flag & 1) throw { code: 'zip' }; if (f.size > MAX) throw { code: 'big' }; const s = await z.start(f), b = blob.slice(s, s + f.packed); if (!f.how) return b; if (f.how !== 8) throw { code: 'notbook' };
    const rd = b.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; if ((n += value.length) > MAX) { rd.cancel(); throw { code: 'big' }; } out.push(value); } return new Blob(out); } }));
}
export async function notesIn(blob) { try { const t = await (await unzip(blob)).text(NOTE); return t ? JSON.parse(t) : null; } catch { return null; } }

/* ---- pages ---- */
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const BLOCK = new Set('p div section article header footer aside main nav h1 h2 h3 h4 h5 h6 ul ol li dl dt dd blockquote pre table tbody thead tfoot tr figure figcaption hr body address center'.split(' ')), SKIP = new Set('script style head title template noscript audio video'.split(' '));
const path = (base, rel) => { try { return dec(new URL(rel, 'http://x/' + base.split('/').map(encodeURIComponent).join('/')).pathname.slice(1)); } catch { return rel; } };
export class Pages { // chapters: [{ blocks: [{ type, t, links? } | { img }], ids }]
  constructor(z, chapters) {
    this.epub = true; this.z = z; this.toc = []; this.P = [null]; this.S = []; this.at = new Map(); this.byId = new Map(); this.pics = new Map();
    chapters.forEach((ch, ci) => {
      let pg = [], n = 0; const pages = [], cut = () => { if (pg.length) pages.push(pg); pg = []; n = 0; };
      const put = (b) => { for (const id of b.ids || []) { this.at.set(ci + '#' + id, this.P.length + pages.length); if (b.t && !this.byId.has(ci + '#' + id)) this.byId.set(ci + '#' + id, b.t); } pg.push({ ...b, o: n }); n += b.t.length + 1; };
      for (const b of ch.blocks) { if (b.img) { put({ ...b, t: '' }); continue; } let t = b.t, cont = false; if (n > PAGE * .6 && n + t.length > PAGE * 1.3) cut(); while (t.length > PAGE * 1.3) { let k = t.lastIndexOf(' ', PAGE); if (k < PAGE / 2) k = PAGE; put({ ...b, t: t.slice(0, k).trimEnd(), cont }); cut(); t = t.slice(k).trimStart(); cont = true; } put({ ...b, t, cont }); if (n > PAGE) cut(); }
      cut(); this.at.set(ci + '#', this.P.length); if (!pages.length) return;
      for (let i = 0; i < pages.length; i += SEC) { const a = this.P.length, part = pages.slice(i, i + SEC); this.P.push(...part); this.S.push([a, a + part.length - 1]); }
    });
    if (this.P.length === 1) throw { code: 'notbook' }; this.N = this.numPages = this.P.length - 1; this.count = this.S.length;
  }
  destroy() { this.pics.forEach((u) => URL.revokeObjectURL(u)); this.pics.clear(); }
  secOf(p) { return Math.max(0, this.S.findIndex(([a, b]) => p >= a && p <= b)); }
  async raw(n) { return { n, rows: [], text: this.P[n].map((b) => b.t).join(' ') }; }
  async pic(name) { if (!this.pics.has(name)) { const b = await this.z.bytes(name).catch(() => null), ext = name.split('.').pop().toLowerCase(); if (!b) return null; this.pics.set(name, URL.createObjectURL(new Blob([await b.arrayBuffer()], { type: { svg: 'image/svg+xml', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }[ext] || 'image/jpeg' }))); } return this.pics.get(name); }
  async section(k) {
    const [a, b] = this.S[k], blocks = []; let chars = 0;
    for (let p = a; p <= b; p++) for (const x of this.P[p]) {
      if (x.img) { const src = await this.pic(x.img); if (src) blocks.push({ fig: true, src, p, o: x.o, alt: x.alt }); continue; }
      chars += x.t.length; const last = blocks[blocks.length - 1]; if (x.cont && last?.runs) { last.runs[last.runs.length - 1].t += ' '; last.runs.push({ p, o: x.o, t: x.t, links: x.links }); } else blocks.push({ type: x.type, runs: [{ p, o: x.o, t: x.t, links: x.links }] });
    }
    return { k, a, b, blocks, chars: chars / (b - a + 1) };
  }
}
function blocksOf(doc, base) {
  const out = []; let cur = null, ids = [];
  const flush = () => { if (cur) { cur.t = cur.pre ? cur.t.trimEnd() : cur.t.replace(/[\s\u00ad]+/g, (m) => m === '\u00ad' ? '' : ' ').trim(); if (cur.t) out.push(cur); else ids = [...cur.ids, ...ids]; } cur = null; };
  const start = (type) => { flush(); cur = { type, t: '', ids }; ids = []; };
  const walk = (e, type) => {
    for (const n of e.childNodes) {
      if (n.nodeType === 3) { if (!cur) { if (!n.data.trim()) continue; start(type); } cur.t += n.data; continue; }
      if (n.nodeType !== 1) continue; const g = n.localName.toLowerCase(); if (SKIP.has(g) || n.hasAttribute('hidden')) continue; if (n.id) (cur && !BLOCK.has(g) ? cur.ids : ids).push(n.id);
      if (g === 'img' || g === 'image') { const s = n.getAttribute('src') || n.getAttribute('href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href'); if (s && !/^(data|https?):/i.test(s)) { flush(); out.push({ img: path(base, s), alt: n.getAttribute('alt') || '', ids }); ids = []; } continue; }
      if (g === 'br') { if (cur) cur.t += ' '; continue; } if (g === 'td' || g === 'th') { walk(n, type); if (cur) cur.t += '   '; continue; }
      if (g === 'a' && n.getAttribute('href') && !/^(https?|mailto|javascript):/i.test(n.getAttribute('href'))) {
        const txt = (n.textContent || '').replace(/\s+/g, ' ').trim(), href = n.getAttribute('href');
        const note = /noteref/.test(n.getAttribute('epub:type') || n.getAttribute('role') || '') || /^[\[(]?(\d{1,3}|[*†‡§])[\])]?$/.test(txt);
        if (note && txt && href.includes('#')) { if (!cur) start(type); (cur.links ||= []).push({ label: txt, href, base }); }
        walk(n, type); continue;
      }
      if (!BLOCK.has(g)) { walk(n, type); continue; }
      const t = /^h[1-6]$/.test(g) ? (g === 'h1' ? 'h1' : g === 'h2' ? 'h2' : 'h3') : g === 'li' ? 'li' : g === 'figcaption' ? 'sm' : BLOCK.has(g) && type !== 'p' && !['p', 'div'].includes(g) ? type : type === 'li' ? 'li' : 'p';
      flush(); if (g === 'li') { start('li'); cur.t = '• '; } walk(n, t); if (cur && cur.t === '• ') cur = null; flush();
    }
  };
  if (doc.body || doc.documentElement) walk(doc.body || doc.documentElement, 'p'); flush(); return out;
}
const parse = (t, type) => { let d = new DOMParser().parseFromString(t, type); if (type !== 'text/html' && d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(t, 'text/html'); return d; };
const tags = (d, n) => [...d.getElementsByTagNameNS('*', n)];
export async function openEpub(blob) {
  const z = await unzip(blob), box = await z.text('META-INF/container.xml'); if (!box) throw { code: 'notbook' }; if (z.files.has('META-INF/rights.xml') || z.files.has('META-INF/sinf.xml')) throw { code: 'drm' };
  const opf = tags(parse(box, 'application/xml'), 'rootfile')[0]?.getAttribute('full-path'), d = opf && parse(await z.text(opf) || '', 'application/xml'); if (!d) throw { code: 'notbook' };
  const items = new Map(tags(d, 'item').map((i) => [i.getAttribute('id'), { href: path(opf, i.getAttribute('href') || ''), type: i.getAttribute('media-type') || '', props: i.getAttribute('properties') || '' }]));
  const spine = tags(d, 'itemref').filter((r) => r.getAttribute('linear') !== 'no').map((r) => items.get(r.getAttribute('idref'))).filter((i) => i && /html|xml/.test(i.type) && !/svg/.test(i.type)), chapters = [];
  for (let at = 0; at < spine.length; at += 12) { const part = spine.slice(at, at + 12), texts = await Promise.all(part.map((i) => z.text(i.href))); part.forEach((i, n) => chapters.push({ href: i.href, blocks: texts[n] ? blocksOf(parse(texts[n], 'application/xhtml+xml'), i.href) : [] })); } // unpacked twelve at a time, kept in order
  const b = new Pages(z, chapters), keyOf = (href, base) => { const [f, id] = href.split('#'), ci = chapters.findIndex((c) => c.href === (f ? path(base, f) : base)); return ci < 0 ? null : ci + '#' + (id ? dec(id) : ''); };
  const where = (href, base) => { const k = keyOf(href, base); return k ? (b.at.get(k) || b.at.get(k.split('#')[0] + '#')) : null; };
  b.noteFor = (href, base) => { const k = keyOf(href, base); return k ? b.byId.get(k) || null : null; };
  b.title = tags(d, 'title')[0]?.textContent.trim(); b.author = tags(d, 'creator')[0]?.textContent.trim();
  b.subjects = tags(d, 'subject').map((x) => x.textContent.trim()).filter(Boolean);
  b.isbn = tags(d, 'identifier').map((x) => x.textContent.trim()).find((x) => /(?:isbn|97[89]|^\d{9}[\dxX]$)/i.test(x)) || '';
  const add = (t, dd, href, base) => { const p = href && where(href, base); if (p && p <= b.N && t.trim()) b.toc.push({ t: t.replace(/\s+/g, ' ').trim(), d: dd, p }); };
  const nav = [...items.values()].find((i) => /\bnav\b/.test(i.props)), ncx = [...items.values()].find((i) => /ncx/.test(i.type));
  if (nav) { const n = parse(await z.text(nav.href) || '', 'application/xhtml+xml'), root = tags(n, 'nav').find((x) => /toc/.test(x.getAttribute('epub:type') || x.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || '')) || tags(n, 'nav')[0]; for (const a of root ? tags(root, 'a') : []) { let dd = -1, e = a; while (e && e !== root) { if (e.localName === 'ol') dd++; e = e.parentNode; } add(a.textContent, Math.min(2, Math.max(0, dd)), a.getAttribute('href'), nav.href); } }
  if (!b.toc.length && ncx) for (const p of tags(parse(await z.text(ncx.href) || '', 'application/xml'), 'navPoint')) { let dd = 0, e = p.parentNode; while (e) { if (e.localName === 'navPoint') dd++; e = e.parentNode; } add(tags(p, 'text')[0]?.textContent || '', Math.min(2, dd), tags(p, 'content')[0]?.getAttribute('src'), ncx.href); }
  const cv = [...items.values()].find((i) => /cover-image/.test(i.props)) || items.get(tags(d, 'meta').find((m) => m.getAttribute('name') === 'cover')?.getAttribute('content')); if (cv && /^image/.test(cv.type)) b.cover = await z.bytes(cv.href).catch(() => null);
  return b;
}
export async function openText(blob) {
  const a = await blob.arrayBuffer(), h = new Uint8Array(a, 0, Math.min(2, a.byteLength)); let t; try { t = new TextDecoder(h[0] === 0xff && h[1] === 0xfe ? 'utf-16le' : h[0] === 0xfe && h[1] === 0xff ? 'utf-16be' : 'utf-8', { fatal: true }).decode(a); } catch { t = new TextDecoder('windows-1252').decode(a); }
  const blocks = [], toc = []; t = t.replace(/\r\n?/g, '\n'); const loose = /\n[ \t]*\n/.test(t);
  for (const q of t.split(loose ? /\n[ \t]*\n+/ : /\n/)) { const s = q.replace(/\s+/g, ' ').trim(); if (!s) continue; const m = s.length < 200 && s.match(/^(#{1,4}) (.+)/); blocks.push(m ? { type: 'h' + Math.min(3, m[1].length), t: m[2] } : { type: /^[-*•] /.test(s) ? 'li' : 'p', t: s }); }
  const b = new Pages(null, [{ blocks }]); b.plain = true; b.P.forEach((p, i) => p?.forEach((x) => { if (x.type[0] === 'h') toc.push({ t: x.t, d: +x.type[1] - 1, p: i }); })); b.toc = toc; return b;
}
