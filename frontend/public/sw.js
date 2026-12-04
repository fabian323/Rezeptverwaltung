// Service Worker: macht die Seite als App installierbar und hält sie offline nutzbar.
// - App-Hülle (HTML/JS/CSS): Netzwerk zuerst, Cache als Rückfall (nach einem Update sofort die neue Version).
// - Lesende API-Aufrufe (Rezepte, Einkaufsliste, Kategorien …): Netzwerk zuerst, bei Ausfall die zuletzt gesehene Kopie
//   (Header X-From-Cache: 1). Schreibende Aufrufe werden nie gecacht. Beim An-/Abmelden wird der API-Cache geleert.
const SHELL = 'gourmetdesk-v2';
const API = 'gd-api';
const READABLE = /^\/api\/(recipes(\/\d+|\/tags)?|categories|shopping(\/count)?|auth\/me|transfers\/incoming)$/;

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== API).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'clear-api') e.waitUntil(caches.delete(API));
});

self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    if (!READABLE.test(url.pathname)) return;
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(API).then(c => c.put(req.url, copy)); }
        return res;
      }).catch(async () => {
        const hit = await caches.open(API).then(c => c.match(req.url));
        if (!hit) return new Response(JSON.stringify({ message: 'offline' }), { status: 503, headers: { 'content-type': 'application/json' } });
        const headers = new Headers(hit.headers); headers.set('X-From-Cache', '1');
        return new Response(await hit.blob(), { status: 200, headers });
      })
    );
    return;
  }

  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(req.mode === 'navigate' ? '/index.html' : req, copy)); }
      return res;
    }).catch(() => caches.match(req.mode === 'navigate' ? '/index.html' : req))
  );
});
