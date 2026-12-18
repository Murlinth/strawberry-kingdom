// Strawberry Kingdom service worker — makes the game installable and playable offline.
// Pages are network-first so game updates arrive immediately; the cache is only an
// offline fallback. Saves live in localStorage and are never touched by this worker.
const CACHE = 'strawberry-kingdom-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png',
               'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // Pages: network first so updates land, cache as offline fallback.
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then(hit => hit || caches.match('./'))));
    return;
  }
  // Static assets (icons, manifest): cache first, refresh in background.
  e.respondWith(caches.match(e.request).then(hit => {
    const refresh = fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => hit);
    return hit || refresh;
  }));
});
