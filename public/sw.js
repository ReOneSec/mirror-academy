// Mirror Academy service worker: pages always come from the network when there is one.
// Without a connection, the last copy of the page (or the homepage) is shown instead.
// API calls, admin and uploads are never cached.
const CACHE = 'ma-v1';
const FALLBACKS = ['/', '/bn'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FALLBACKS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Build files never change once published (their names carry a hash), so keep a copy for offline use.
  if (url.origin === self.location.origin && url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }
  if (req.mode !== 'navigate') return;
  if (url.origin !== self.location.origin || url.pathname.startsWith('/admin') || url.pathname.startsWith('/api')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        return (
          (await cache.match(req)) ||
          (await cache.match(url.pathname.startsWith('/bn') ? '/bn' : '/')) ||
          Response.error()
        );
      })
  );
});
