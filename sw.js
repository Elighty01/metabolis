// Keeps the course working without a connection. Only used on an ordinary web host, never inside Claude.
//   code, lessons and styles: newest first, the saved copy if there is no connection
//   models, pictures, fonts and libraries: the saved copy first, because they are large and rarely change
// The Me page can ask for everything at once ("Save the whole course on this device").
const NAME = 'metabolis-1', BIG = /\/(assets|fonts|vendor|icons)\//;
const CORE = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/config.js', 'content/index.json', 'fonts/gabarito.woff2', 'fonts/atkinson-normal.woff2', 'assets/img/home.webp'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('metabolis-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
const put = async (req, res) => { if (res.ok && res.type === 'basic') (await caches.open(NAME)).put(req, res.clone()); return res; };
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(BIG.test(u.pathname) ? caches.match(e.request).then((r) => r || fetch(e.request).then((x) => put(e.request, x))) : fetch(e.request).then((x) => put(e.request, x)).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
self.addEventListener('message', async (e) => {
  if (e.data !== 'all') return; const say = (m) => e.source.postMessage(m); try { const { files } = await (await fetch('offline.json', { cache: 'no-store' })).json(), c = await caches.open(NAME); let n = 0; const q = [...files]; const run = async () => { while (q.length) { const f = q.shift(); if (!(await c.match(f))) await c.add(f); n++; if (n % 5 === 0 || n === files.length) say({ offline: n / files.length }); } }; await Promise.all([run(), run(), run(), run()]); say({ offline: 1, done: true }); } catch { say({ offline: 0, error: true }); }
});
