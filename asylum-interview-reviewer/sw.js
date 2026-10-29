// Offline worker for immigration.fyi. The first visit precaches the
// tool's own assets, so it works offline from then on (RB 2026-07-26); fetches
// stay network-first, so an updated tool is never masked by a stale copy.
const C = 'ifyi-asylum-interview-reviewer-v1';
const PRECACHE = ['./', 'index.html', 'manifest.webmanifest', 'favicon.ico',
                  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
                  'icons/icon-maskable-512.png', 'icons/icon-180.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(k =>
    Promise.all(PRECACHE.map(u => k.add(u).catch(() => null)))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request)
    .then(r => { const c = r.clone();
                 caches.open(C).then(k => k.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true})
      .then(hit => hit || caches.match('index.html'))));
});
