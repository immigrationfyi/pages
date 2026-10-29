/* dates.immigration.fyi — service worker
 *
 * Offline-first app shell + the jsPDF library, so the date converter works
 * without a connection. Calendar conversion uses the browser's own Intl
 * engine — no network, no data leaves the device. The only sensitive thing a
 * user might type is a case/matter reference or a label, and that is held in
 * memory and printed straight into the PDF, never cached or uploaded.
 *
 * Bump CACHE_VERSION whenever index.html, the manifest, or the icons change.
 */
const CACHE_VERSION = "dates-v13-www-1b1ce332";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;

const SHELL_ASSETS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "icons/apple-touch-icon.png",
];

/* jsPDF is inlined in index.html — the page makes no CDN requests, so there
 * is nothing cross-origin to cache. */

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_ASSETS);
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.startsWith(CACHE_VERSION)).map((k) => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin) return;                      // leave anything else to the network

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match("index.html")))
  );
});
