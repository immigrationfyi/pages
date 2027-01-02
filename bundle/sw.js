/* bundle.immigration.fyi — service worker
 * Offline-first app shell. Documents are never uploaded; this only caches the
 * app so the bundle builder works without a connection. All libraries are
 * inlined in index.html or served same-origin (./tesseract/) — the page makes
 * no CDN requests, so nothing about a visit leaks off the device.
 *
 * Bump CACHE_VERSION whenever index.html or the precache list change.
 */
const CACHE_VERSION = "bundle-v11-www-ba5044f6";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

/* Same-origin app shell — install fails if any of these are missing. */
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

/* Same-origin Tesseract OCR assets (library, worker, wasm cores, eng
 * traineddata) needed for offline OCR. Cached best-effort so a hiccup on the
 * multi-megabyte files never blocks install. */
const CORE_LIBS = [
  "/tesseract/tesseract.min.js",
  "/tesseract/worker.min.js",
  "/tesseract/core/tesseract-core-simd-lstm.wasm.js",
  "/tesseract/core/tesseract-core-lstm.wasm.js",
  "/tesseract/lang/eng.traineddata.gz",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL_ASSETS);
    // Best-effort: don't fail install if a large-file request hiccups.
    await Promise.allSettled(
      CORE_LIBS.map(async (url) => {
        try {
          const res = await fetch(url, { cache: "no-cache" });
          if (res.ok) await shell.put(url, res.clone());
        } catch (_) { /* will be fetched + cached at runtime */ }
      })
    );
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

/* Let the page trigger an immediate update via postMessage({type:"SKIP_WAITING"}). */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  // App navigations: network-first, fall back to the cached shell when offline.
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(SHELL_CACHE);
        cache.put("index.html", fresh.clone());
        return fresh;
      } catch (_) {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match("index.html")) || (await cache.match("./")) ||
               Response.error();
      }
    })());
    return;
  }

  // Same-origin static assets: cache-first, refresh in the background.
  if (sameOrigin) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const hit = await cache.match(req);
      const network = fetch(req).then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      return hit || (await network) || Response.error();
    })());
    return;
  }

  // Everything else (e.g. Google Translate): straight to network.
});
