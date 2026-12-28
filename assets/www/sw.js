// Keeps the website working with no internet: the app is stored on first visit, the dictionary right after.
const V = 'nightstand-VERSION', CORE = ["./", "app.js", "learn.js", "news.js", "xray.js", "recall.js", "scramble.js", "more.js", "discover.js", "match.js", "understand.js", "ai.js", "bookmind.js", "stats.js", "covers.js", "turn.js", "kinds.js", "store.js", "extract.js", "annotate.js", "pdfwrite.worker.js", "dict.js", "epub.js", "cloud.js", "ocr.js", "finance.js", "device.js", "local.js", "article.js", "readability.js", "sorter.js", "namer.js", "android.js", "gdrive.js", "config.js", "pdf.min.js", "pdf.worker.min.js", "pdf-lib.min.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "fonts/atkinson-hyperlegible-latin-400-normal.woff2", "fonts/atkinson-hyperlegible-latin-700-normal.woff2", "fonts/literata-latin-400-normal.woff2", "fonts/literata-latin-700-normal.woff2", "fonts/lora-latin-400-normal.woff2", "fonts/lora-latin-700-normal.woff2", "fonts/merriweather-latin-400-normal.woff2", "fonts/merriweather-latin-700-normal.woff2"], DICT = Array.from({ length: 32 }, (_, i) => `dict/${i}.json`), LEARN = ["learn/course.json", "learn/charts.js", "learn/fonts/sans.woff2", "learn/fonts/serif.woff2", ...Array.from({ length: 27 }, (_, i) => `learn/p${String(i).padStart(2, '0')}.json`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('nightstand-') && k !== V && k !== 'nightstand-dict') await caches.delete(k); await self.clients.claim();
  const c = await caches.open('nightstand-dict'); for (const d of DICT) if (!await c.match(d)) await c.add(d).catch(() => {});
  const l = await caches.open('nightstand-learn'); for (const f of LEARN) if (!await l.match(f)) await l.add(f).catch(() => {});
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith((async () => { const r = await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await caches.match('./')); return r || fetch(e.request); })());
});
