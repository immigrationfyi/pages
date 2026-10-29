const C = 'section3c-2026-06-30-richcopy';
const ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/favicon.ico', '/ecs-example.pdf',
  '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-512-maskable.png'];
self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS)).catch(() => {})); });
self.addEventListener('activate', e => { e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  // Network-first for the page itself, so content edits show up on the next
  // online visit without bumping the cache version (the old cache-first rule is
  // why an updated index.html could stay invisible). Cache-first for the static
  // assets (icons, the ECS example PDF), which rarely change.
  const isDoc = e.request.mode === 'navigate' || u.pathname === '/' || u.pathname === '/index.html';
  if (isDoc) {
    e.respondWith(fetch(e.request).then(resp => {
      const cp = resp.clone(); caches.open(C).then(c => c.put(e.request, cp)); return resp;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('/'))));
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(resp => {
      const cp = resp.clone(); caches.open(C).then(c => c.put(e.request, cp)); return resp;
    }).catch(() => caches.match('/'))));
  }
});
