// Keeps the course working without a connection. Only used on an ordinary web host, never inside Claude.
//   code, lessons and styles: newest first, the saved copy if there is no connection
//   models, pictures, fonts and libraries: the saved copy first, because they are large and rarely change
// tools/files.mjs writes the stamp. After any change to the course the stamp is new, so browsers start this file again, and tidy()
// throws away the saved copies that are out of date, and only those. The Me page can keep everything on the device ("all").
const NAME = 'metabolis-1', STAMP = 'aa0120c5cd', BIG = /\/(assets|fonts|vendor|icons)\//;
const CORE = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/config.js', 'content/index.json', 'fonts/gabarito.woff2', 'fonts/atkinson-normal.woff2', 'assets/img/home.webp'];
const list = async () => (await (await fetch('offline.json', { cache: 'no-store' })).json()).files;
const sum = async (r) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))].slice(0, 5).map((b) => b.toString(16).padStart(2, '0')).join('');
const place = (q) => decodeURI(new URL(q.url).pathname).slice(new URL(self.registration.scope).pathname.length);
/** Is the saved copy r of file p the right one? O: the checksums of the version that was saved last, which spare most of the work. */
const right = async (p, r, F, O) => O[p] === F[p] || await sum(r) === F[p], last = async (c) => { const r = await c.match('sums'); return r ? r.json() : {}; };
const put = async (req, res) => { if (res.ok && res.type === 'basic') (await caches.open(NAME)).put(req, res.clone()); return res; };

async function tidy() {
  for (const n of await caches.keys()) if (n.startsWith('metabolis-') && n !== NAME) await caches.delete(n);
  const F = await list(), c = await caches.open(NAME), O = await last(c); let n = 0;
  for (const q of await c.keys()) if (BIG.test('/' + place(q)) && !(place(q) in F && await right(place(q), await c.match(q), F, O))) { await c.delete(q); n++; }
  return n;
}
/** Fetches what is missing or out of date: everything, or only what is saved here already. */
async function keep(say, only) {
  try {
    const F = await list(), c = await caches.open(NAME), O = await last(c), q = Object.keys(F), all = q.length; let n = 0;
    const run = async () => { while (q.length) { const f = q.shift(), old = await c.match(f); if (old ? !await right(f, old, F, O) : !only) { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); await c.put(f, r); } if (++n % 5 === 0 || n === all) say({ offline: n / all }); } };
    await Promise.all([run(), run(), run(), run()]); if (!only) await c.put('kept', new Response('yes')); await c.put('sums', new Response(JSON.stringify(F))); await c.put('stamp', new Response(STAMP)); say({ offline: 1, done: true });
  } catch { say({ offline: 0, error: true }); }
}
/** Asked by every page as it opens: is the course kept here, and are the saved copies of this version? */
let work = null;
async function check(say) { const c = await caches.open(NAME), k = await c.match('kept'), t = await c.match('stamp'); say({ kept: !!k }); if (!t || await t.text() !== STAMP) await (work ??= keep(() => {}, !k).finally(() => { work = null; })); }

self.addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(CORE.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(tidy().catch(() => 0).then(async (n) => { await self.clients.claim(); if (n) for (const c of await self.clients.matchAll()) c.postMessage({ renewed: n }); })); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const saved = (o) => caches.match(e.request, o), any = async () => (await saved({ ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()), net = () => fetch(e.request).then((r) => put(e.request, r)).catch(any);
  e.respondWith(BIG.test(u.pathname) ? saved().then((r) => r || net()) : net());
});
self.addEventListener('message', (e) => { const say = (m) => e.source.postMessage(m); if (e.data === 'all') e.waitUntil(keep(say)); if (e.data === 'check') e.waitUntil(check(say)); });
