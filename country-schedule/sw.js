/* country.immigration.fyi — service worker
 *
 * Offline-first app shell + the pdf-lib library, so the schedule builder works
 * without a connection. This tool handles only GENERIC country-background
 * material (no client data), so caching is straightforward — there is nothing
 * sensitive to keep out of the cache, and the documents you load are processed
 * in memory and never fetched over the network.
 *
 * Bump CACHE_VERSION whenever index.html, the manifest, or the icons change.
 */
const CACHE_VERSION = "country-v12-www-5dae0153";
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

/* pdf-lib is inlined in index.html — the page makes no CDN requests, so there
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
