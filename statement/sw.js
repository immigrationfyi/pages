/* statement.immigration.fyi service worker
 *
 * Offline-first app shell + the jsPDF library, so the witness-statement
 * builder works without a connection. Everything is done in the page: the
 * statement you type is held in memory and printed straight into the PDF (or
 * a JSON file you choose to save). It is never cached or uploaded. A witness
 * statement is sensitive personal data, so this is by design.
 *
 * Bump CACHE_VERSION whenever index.html, the manifest, or the icons change.
 */
const CACHE_VERSION = "statement-v11-www-15fc132f";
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

/* jsPDF and JSZip are inlined in index.html — the page makes no CDN
 * requests, so there is nothing cross-origin to cache. */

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
