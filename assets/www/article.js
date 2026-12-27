// A web page or blog post becomes a small EPUB: the words and pictures of the article, without the menus and adverts around it.
import { Readability } from './readability.js';
import { zip } from './epub.js';
const X = 'http://www.w3.org/1999/xhtml', esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
export const linkIn = (text) => { const m = String(text || '').match(/https?:\/\/[^\s<>"]+/i); if (!m) return null; try { return tidy(m[0].replace(/[).,;!?'”’]+$/, (e) => e.startsWith(')') && m[0].includes('(') ? ')' : '')); } catch { return null; } };
export function tidy(u) { const x = new URL(u); x.hash = ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|igshid|mc_[ce]id)/i.test(k)) x.searchParams.delete(k); return x.href; }
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
async function get(u, max) { const r = await fetch('/_web?u=' + encodeURIComponent(u) + (max ? '&max=' + max : '')).catch(() => null); if (!r?.ok) throw { code: r?.headers.get('X-Err') || 'web' }; return { bytes: new Uint8Array(await r.arrayBuffer()), url: r.headers.get('X-Url') || u, type: r.headers.get('X-Type') || '' }; }
function words(r) { const head = new TextDecoder('latin1').decode(r.bytes.subarray(0, 3000)), c = (r.type.match(/charset=["']?([\w-]+)/i) || head.match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1]; try { return new TextDecoder(c || 'utf-8').decode(r.bytes); } catch { return new TextDecoder().decode(r.bytes); } }
const abs = (u, base) => { try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
// the picture to take when a page offers several sizes: the biggest up to a phone's needs
const best = (set) => { const l = (set || '').split(/,\s+/).map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([u, w]) => ({ u, w: parseFloat(w) * (/x$/.test(w || '') ? 800 : 1) || 1 })).sort((a, b) => a.w - b.w); return (l.filter((x) => x.w <= 1400).at(-1) || l[0])?.u; };
const PIC = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' };
const PAID_LINE = "The free part ends here. The rest is for this site's members.";
const wcount = (el) => ((el?.textContent || '').trim().match(/\S+/g) || []).length;
const NOISE = [
  '.subscription-widget-wrap', '.subscription-widget', '.subscribe-widget', '.subscribe-dialog',
  '.paywall-login', '.paywall-jump', '.paywall-title', '.paywall-subtitle', '.paywall-cta', '.paywall-fade',
  '.paywall-upsell', '.paywall-box', '.paywall-banner', '.paywall-overlay', '.paywall-modal', '.post-ufi', '.captcha-container',
  '[role="dialog"]', '[role="alertdialog"]', '[aria-modal="true"]',
  '.subscribe-box', '.subscribe-prompt', '.subscribe-banner', '.subscribe-modal', '.subscribe-wall', '.subscribe-overlay', '.subscribe-popup', '.subscribe-cta',
  '.newsletter-box', '.newsletter-signup', '.newsletter-form', '.newsletter-widget', '.newsletter-popup', '.newsletter-modal', '.newsletter-banner', '.newsletter-cta',
  '.cookie-banner', '.cookie-notice', '.cookie-consent', '.cookie-popup', '.cookie-wall', '.cookie-bar',
  '#cookie-banner', '#cookie-notice', '#cookie-consent', '#onetrust-consent-sdk', '.onetrust-pc-dark-filter', '#CybotCookiebotDialog', '.qc-cmp2-container', '.fc-consent-root', '.cc-window',
  '.login-modal', '.login-wall', '.login-overlay', '.login-box', '.login-prompt',
  '.signup-wall', '.signup-modal', '.signup-overlay', '.signup-box', '.signin-wall', '.signin-modal',
  '.modal-backdrop', '.modal-overlay', '.gate-overlay', '.regwall', '.metered-paywall', '.tp-modal', '.tp-backdrop', '.piano-offer',
  '.modal', '.dialog', '.overlay', '.popup', '.backdrop',
];
const isFreeFalse = (v) => v === false || v === 0 || (typeof v === 'string' && /(?:^|\/)(false|no|0)$/i.test(v.trim()));
const isHiddenStyle = (s) => /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0+)?(?:\s*!important)?\s*(?:;|$)|(?:-webkit-)?filter\s*:[^;]*blur\s*\(|max-height\s*:\s*0(?:px|em|rem|%)?(?:\s*!important)?\s*(?:;|$)|color\s*:\s*transparent)/i.test(s || '');
const readStrLit = (src, i) => {
  const q = src[i]; if (q !== '"' && q !== "'") return null;
  let j = i + 1; while (j < src.length) { const c = src[j++]; if (c === '\\') { j++; continue; } if (c === q) return src.slice(i, j); }
  return null;
};
const unescapeSingle = (lit) => lit.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|['"\\bfnrtv0])/g, (_, e) => e[0] === 'u' || e[0] === 'x' ? String.fromCharCode(parseInt(e.slice(1), 16)) : ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' }[e] ?? e));
function parsePreloads(src) {
  const m = src.match(/window\._preloads\s*=\s*/); if (!m) return null;
  let i = m.index + m[0].length; while (i < src.length && /\s/.test(src[i])) i++;
  if (src.startsWith('JSON.parse(', i)) {
    i += 11; while (i < src.length && /\s/.test(src[i])) i++;
    const lit = readStrLit(src, i); if (!lit) return null;
    try { const inner = lit[0] === '"' ? JSON.parse(lit) : unescapeSingle(lit); return JSON.parse(inner); } catch { return null; }
  }
  if (src[i] === '{') {
    let depth = 0, j = i;
    while (j < src.length) {
      const c = src[j];
      if (c === '"' || c === "'") { const lit = readStrLit(src, j); if (!lit) return null; j += lit.length; continue; }
      if (c === '{') depth++; else if (c === '}' && --depth === 0) { try { return JSON.parse(src.slice(i, j + 1)); } catch { return null; } }
      j++;
    }
  }
  return null;
}
function readPageMeta(d) {
  const meta = { paid: false, paySelectors: [], bodyHtml: '', articleBody: '', title: '', byline: '', siteName: '', publishedTime: '', lang: '' };
  const walk = (n, depth = 0) => {
    if (!n || typeof n !== 'object' || depth > 12) return;
    if (Array.isArray(n)) { for (const x of n) walk(x, depth + 1); return; }
    if ('isAccessibleForFree' in n && isFreeFalse(n.isAccessibleForFree)) { meta.paid = true; if (typeof n.cssSelector === 'string' && n.cssSelector.trim()) meta.paySelectors.push(n.cssSelector.trim()); }
    if (!meta.articleBody && typeof n.articleBody === 'string' && n.articleBody.trim().length > 40) meta.articleBody = n.articleBody.trim();
    if (!meta.title && typeof (n.headline || n.name) === 'string' && (n['@type'] || '').toString().match(/Article|Post|Page/i)) meta.title = (n.headline || n.name).trim();
    if (!meta.byline && n.author) { const a = Array.isArray(n.author) ? n.author[0] : n.author; meta.byline = typeof a === 'string' ? a : (a?.name || ''); }
    if (!meta.publishedTime && typeof n.datePublished === 'string') meta.publishedTime = n.datePublished;
    if (!meta.siteName && typeof n.publisher?.name === 'string') meta.siteName = n.publisher.name;
    if (n['@graph']) walk(n['@graph'], depth + 1);
    if (n.hasPart) walk(n.hasPart, depth + 1);
    if (n.mainEntity) walk(n.mainEntity, depth + 1);
  };
  for (const s of d.querySelectorAll('script[type="application/ld+json"]')) {
    try { walk(JSON.parse((s.textContent || '').trim())); } catch { /* ignore broken JSON-LD */ }
  }
  for (const s of d.querySelectorAll('script')) {
    const t = s.textContent || ''; if (!t.includes('window._preloads')) continue;
    const pre = parsePreloads(t); if (!pre || typeof pre !== 'object') continue;
    const post = pre.post && typeof pre.post === 'object' ? pre.post : null;
    const aud = post?.audience ?? pre.audience;
    if (typeof aud === 'string' && aud.trim() && aud.trim() !== 'everyone') meta.paid = true;
    if (post) {
      if (!meta.bodyHtml && typeof post.body_html === 'string' && post.body_html.trim()) meta.bodyHtml = post.body_html;
      if (!meta.title && typeof post.title === 'string') meta.title = post.title;
      if (!meta.byline && Array.isArray(post.publishedBylines) && post.publishedBylines[0]?.name) meta.byline = post.publishedBylines[0].name;
      if (!meta.publishedTime && typeof post.post_date === 'string') meta.publishedTime = post.post_date;
    }
    if (!meta.siteName && typeof pre.pub?.name === 'string') meta.siteName = pre.pub.name;
  }
  return meta;
}
function fixUrls(root, base) {
  for (const i of root.querySelectorAll('img')) {
    const src = i.getAttribute('src') || '', real = best(i.getAttribute('data-srcset') || i.getAttribute('srcset') || i.closest('picture')?.querySelector('source')?.getAttribute('srcset')) || i.getAttribute('data-src') || i.getAttribute('data-original') || i.getAttribute('data-lazy-src') || src, u = abs(real, base);
    for (const a of ['srcset', 'data-srcset', 'data-src', 'data-original', 'data-lazy-src']) i.removeAttribute(a);
    u ? i.setAttribute('src', u) : i.remove();
  }
  for (const a of root.querySelectorAll('a[href]')) { const u = abs(a.getAttribute('href'), base); u ? a.setAttribute('href', u) : a.removeAttribute('href'); }
}
function unhidePublic(d) {
  const dropProp = /^(?:(?:-webkit-)?filter|max-height|overflow(?:-[xy])?|(?:-webkit-)?mask-image|clip-path|opacity|color|pointer-events|user-select)$/i;
  for (const el of [...d.body.querySelectorAll('[style]')]) {
    if (!el.isConnected) continue;
    const raw = el.getAttribute('style') || '';
    if (/linear-gradient/i.test(raw) && /position\s*:\s*(?:absolute|fixed)/i.test(raw) && wcount(el) === 0 && !el.querySelector('img')) { el.remove(); continue; }
    if (!/(?:blur\s*\(|max-height|overflow(?:-[xy])?\s*:\s*(?:hidden|clip)|mask-image|clip-path|opacity\s*:\s*0|color\s*:\s*transparent|pointer-events\s*:\s*none|user-select\s*:\s*none)/i.test(raw)) continue;
    const clipped = /max-height|overflow(?:-[xy])?\s*:\s*(?:hidden|clip)/i.test(raw);
    const keep = [];
    for (const part of raw.split(';')) {
      const idx = part.indexOf(':'); if (idx < 0) continue;
      const k = part.slice(0, idx).trim(), v = part.slice(idx + 1).trim();
      if (dropProp.test(k)) {
        if (/^(?:-webkit-)?filter$/i.test(k) && !/blur\s*\(/i.test(v)) keep.push(`${k}:${v}`);
        else if (/^overflow/i.test(k) && !/^(?:hidden|clip)/i.test(v)) keep.push(`${k}:${v}`);
        else if (/^opacity$/i.test(k) && !/^0(?:\.0+)?(?:\s*!important)?$/i.test(v)) keep.push(`${k}:${v}`);
        else if (/^color$/i.test(k) && !/^transparent(?:\s*!important)?$/i.test(v)) keep.push(`${k}:${v}`);
        continue;
      }
      if (clipped && /^height$/i.test(k)) continue;
      keep.push(`${k}:${v}`);
    }
    keep.length ? el.setAttribute('style', keep.join(';')) : el.removeAttribute('style');
  }
}
function cleanNoise(d, paid, loggedIn, paySelectors = []) {
  const safeWrap = (el) => el.matches('html,body,article,main') || !!el.querySelector('article,main');
  if (paid) {
    for (const el of [...d.body.querySelectorAll('[hidden],[aria-hidden="true"],[style]')]) {
      if (!el.isConnected || safeWrap(el)) continue;
      if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true' || isHiddenStyle(el.getAttribute('style') || '')) el.remove();
    }
    for (const sel of ['.paywall', '.subscriber-only', '.members-only', ...paySelectors]) {
      try { for (const el of [...d.querySelectorAll(sel)]) if (el.isConnected && !safeWrap(el)) el.remove(); } catch { /* ignore invalid selector */ }
    }
  }
  const bare = d.body.cloneNode(true); bare.querySelectorAll('script,style,noscript,template').forEach((x) => x.remove()); const totalWords = wcount(bare);
  const sels = paid || loggedIn ? NOISE : [...NOISE, '.paywall', '.subscriber-only', '.members-only'];
  for (const sel of sels) {
    let nodes; try { nodes = [...d.querySelectorAll(sel)]; } catch { continue; }
    for (const el of nodes) {
      if (!el.isConnected || safeWrap(el)) continue;
      if (totalWords > 40 && wcount(el) > totalWords * 0.5) continue;
      el.remove();
    }
  }
}
// "Also read: …" lines and Subscribe / Share buttons that sit between the paragraphs
const PROMO = /^(?:also read|read also|read more|read next|must read|see also|more on this|यह भी पढ़ें|ये भी पढ़ें)\s*[:|\-–—।]/i;
function cleanBetween(d) {
  for (const w of d.querySelectorAll('.button-wrapper,.captioned-button-wrap')) if ([...w.querySelectorAll('a')].some((x) => /\/subscribe\b|action=share|\/comments\b|\/leaderboard\b|\/referrals?\b/i.test(x.getAttribute('href') || ''))) w.remove();
  for (const p of d.querySelectorAll('p,li,h3,h4,h5,h6')) { const t = p.textContent.trim(), m = t.match(PROMO), l = [...p.querySelectorAll('a')].map((x) => x.textContent.trim()).join(' '); if (m && t.length < 250 && l && t.length - m[0].length <= l.length + 3) p.remove(); }
  for (const x of d.querySelectorAll('h1,h2,h3,h4,h5,h6')) if (/header|heading/i.test(x.className)) x.removeAttribute('class'); // Readability throws out anything called "header": every heading of a Substack post
}
// the picture and the line under the title often sit outside the block with the text, and are lost with it
function leadOf(d, c) {
  const scope = d.querySelector('article') || d.querySelector('main'), h1 = scope?.querySelector('h1'); if (!h1) return;
  const outside = (x) => !x.closest('aside,nav,footer'), first = [...scope.querySelectorAll('p')].find((x) => wcount(x) >= 12 && !x.closest('figure') && outside(x) && h1.compareDocumentPosition(x) & 4), before = (x) => first && x.compareDocumentPosition(first) & 4, has = (t) => c.body.textContent.replace(/\s+/g, ' ').includes(t);
  const fig = [...scope.querySelectorAll('figure')].find((x) => x.querySelector('img') && outside(x)), src = fig?.querySelector('img').getAttribute('src'); if (fig && before(fig) && ![...c.querySelectorAll('img')].some((i) => i.getAttribute('src') === src)) c.body.prepend(c.importNode(fig, true));
  const sub = h1.nextElementSibling, t = sub?.textContent.replace(/\s+/g, ' ').trim(); if (sub && (/^h[23]$/i.test(sub.localName) || /summary|subtitle|standfirst|dek\b|deck|excerpt/i.test(sub.className)) && !/^(?:by|published|updated|posted)\b/i.test(t) && wcount(sub) > 3 && wcount(sub) < 60 && !sub.querySelector('a') && !has(t)) { const p = c.createElement('p'), em = c.createElement('em'); em.textContent = t; p.append(em); c.body.prepend(p); }
}
/** Parses already-loaded HTML into { name, blob, web, site, partial? }. opts.loggedIn keeps what the signed-in page shows. */
export async function articleFromHtml(html, url, opts = {}) {
  let web = url; try { web = tidy(url); } catch { /* keep as given */ }
  const loggedIn = !!opts.loggedIn;
  const d = new DOMParser().parseFromString(html || '', 'text/html');
  if (!d.body) throw { code: 'article' };
  try { const k = new URL(d.querySelector('link[rel="canonical"]').getAttribute('href'), web), w = new URL(web); if (k.host === w.host && k.pathname === w.pathname) web = tidy(k.href); } catch { /* none */ } // the page's own address, without whatever the sharing app hung on it: the same article is one book
  const meta = readPageMeta(d);
  const paid = !loggedIn && (meta.paid || [...d.querySelectorAll('.paywall')].some((x) => wcount(x) > 0)); // an empty box is only a leftover of the template
  if (loggedIn) d.querySelectorAll('[data-ns-unseen]').forEach((x) => x.remove()); // only what the site really shows this member
  fixUrls(d, url);
  d.querySelectorAll('.mw-editsection').forEach((x) => x.remove()); // scripts and noscript stay: Readability takes the author and late-loading pictures from them
  if (!paid && !loggedIn) unhidePublic(d);
  cleanNoise(d, paid, loggedIn, meta.paySelectors); cleanBetween(d);
  const heads = [...d.querySelectorAll('h1')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => x.length > 3);
  const minLen = paid ? 20 : 200;
  let a = null; try { a = new Readability(d.cloneNode(true), { charThreshold: paid ? 20 : 250 }).parse(); } catch (e) { console.warn(e); }
  if ((!a || (a.textContent || '').trim().length < minLen) && paid) {
    const scope = d.querySelector('article,main') || d.body;
    const free = [...scope.querySelectorAll('h1,h2,h3,p,blockquote,li')].filter((el) => !el.closest('nav,header,footer,aside,form,button') && wcount(el) > 0);
    const txt = free.map((x) => x.textContent.trim()).join('\n');
    if (txt.length >= 20) a = { title: heads[0] || d.title || '', siteName: d.querySelector('meta[property="og:site_name"]')?.content || '', byline: '', publishedTime: '', lang: d.documentElement.lang || 'en', content: free.map((x) => x.outerHTML).join(''), textContent: txt };
  }
  let usedFallback = false;
  if ((!a || (a.textContent || '').trim().length < minLen) && !paid && !loggedIn) {
    let rawHtml = '';
    if (meta.bodyHtml) rawHtml = meta.bodyHtml;
    else if (meta.articleBody) rawHtml = meta.articleBody.split(/\n{2,}|\r\n|\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
    if (rawHtml) {
      const fd = new DOMParser().parseFromString(rawHtml, 'text/html');
      fixUrls(fd, url);
      const txt = (fd.body.textContent || '').trim();
      if (txt.length >= 100) { usedFallback = true; a = { title: meta.title || heads[0] || d.title || '', siteName: meta.siteName || d.querySelector('meta[property="og:site_name"]')?.content || '', byline: meta.byline || '', publishedTime: meta.publishedTime || '', lang: d.documentElement.lang || 'en', content: fd.body.innerHTML, textContent: txt }; }
    }
  }
  if (!a || (a.textContent || '').trim().length < (usedFallback ? 100 : minLen)) throw { code: 'article' };
  const c = new DOMParser().parseFromString(a.content, 'text/html'); if (!usedFallback) leadOf(d, c);
  for (const f of c.querySelectorAll('iframe')) { const u = abs(f.getAttribute('src'), url), y = u.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{6,})/), v = u.match(/player\.vimeo\.com\/video\/(\d+)/); if (!y && !v) continue; const p = c.createElement('p'), k = c.createElement('a'); k.href = y ? 'https://www.youtube.com/watch?v=' + y[1] : 'https://vimeo.com/' + v[1]; k.textContent = 'Video: ' + (f.getAttribute('title')?.trim() || (y ? 'YouTube' : 'Vimeo')); p.append(k); f.replaceWith(p); }
  c.querySelectorAll('script,style,iframe,object,embed,form,button,input,svg,video,audio,noscript,link,meta').forEach((x) => x.remove());
  const pics = [], imgs = [...c.querySelectorAll('img')], had = new Map(); let room = 25e6;
  const one = async (i) => { const u = i.getAttribute('src'); try { if (!had.has(u)) had.set(u, get(u, 6e6).then((p) => { const t = p.type.split(';')[0].trim().toLowerCase(), e = PIC[t]; if (!e || p.bytes.length < 200 || p.bytes.length > 6e6 || (room -= p.bytes.length) < 0) return null; const n = `images/${pics.length + 1}.${e}`; pics.push({ n, t, b: p.bytes }); return n; })); const n = await had.get(u); n ? i.setAttribute('src', n) : i.remove(); } catch { i.remove(); } };
  for (const i of imgs.slice(40)) i.remove(); const wait = imgs.slice(0, 40); await Promise.all([0, 1, 2, 3].map(async () => { while (wait.length) await one(wait.shift()); }));
  for (const e of c.body.querySelectorAll('*')) for (const t of [...e.attributes]) if (!['href', 'src', 'alt', 'colspan', 'rowspan'].includes(t.name)) e.removeAttribute(t.name);
  if (paid) { const p = c.createElement('p'), em = c.createElement('em'); em.textContent = PAID_LINE; p.append(em); c.body.append(p); }
  let host = ''; try { host = new URL(web).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  const site = (a.siteName || meta.siteName || host).trim(), full = (a.title || meta.title || site || 'Article').replace(/\s+/g, ' ').trim(), title = heads.find((x) => full.startsWith(x)) || full, when = a.publishedTime && !isNaN(Date.parse(a.publishedTime)) ? new Date(a.publishedTime).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '', by = [a.byline?.replace(/\s+/g, ' ').trim().slice(0, 120), site, when].filter(Boolean).join(' · ');
  for (const x of [...c.querySelectorAll('h1,h2')].slice(0, 1)) if (x.textContent.replace(/\s+/g, ' ').trim() === title) x.remove(); // Readability knows the title again only in Latin letters
  const body = [...c.body.childNodes].map((x) => new XMLSerializer().serializeToString(x)).join('').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), x = '<?xml version="1.0" encoding="utf-8"?>\n';
  const blob = await zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', x + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['book.opf', x + `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${esc(web)}</dc:identifier><dc:title>${esc(title)}</dc:title><dc:language>${esc(a.lang || 'en')}</dc:language><dc:creator>${esc(a.byline || site)}</dc:creator><dc:source>${esc(web)}</dc:source><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="a" href="article.xhtml" media-type="application/xhtml+xml"/>${pics.map((p, i) => `<item id="p${i}" href="${p.n}" media-type="${p.t}"/>`).join('')}</manifest><spine><itemref idref="a"/></spine></package>`],
    ['nav.xhtml', x + `<html xmlns="${X}" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${esc(title)}</title></head><body><nav epub:type="toc"><ol><li><a href="article.xhtml">${esc(title)}</a></li></ol></nav></body></html>`],
    ['article.xhtml', x + `<html xmlns="${X}"><head><title>${esc(title)}</title></head><body><h1>${esc(title)}</h1><figcaption>${esc(by)}</figcaption>${body}</body></html>`], ...pics.map((p) => [p.n, p.b])]);
  return { name: title.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim() + '.epub', blob, web, site, ...(paid ? { partial: true } : {}) };
}
/** Returns { name, blob, web, site, partial? } for a link, or a PDF as it is. */
export async function article(link) {
  const r = await get(link), web = tidy(r.url); if (/application\/pdf/i.test(r.type) || new TextDecoder('latin1').decode(r.bytes.subarray(0, 5)) === '%PDF-') return { name: dec(new URL(web).pathname.split('/').pop() || 'Document').replace(/\.pdf$/i, '') + '.pdf', blob: new Blob([r.bytes], { type: 'application/pdf' }) };
  if (r.type && !/html|xml|text\/plain/i.test(r.type)) throw { code: 'article' };
  return articleFromHtml(words(r), r.url);
}
