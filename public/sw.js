// Access Labs Apps — service worker
// App-shell precache + runtime stale-while-revalidate for static assets and
// media (illustrations + narration audio). Entitlement checks (verifyBookAccess)
// and other backend functions are POSTs that the SW does not intercept — they
// are always network when online, and the app's offlineLibrary (IndexedDB)
// serves cached content/narration/timings when offline.

const CACHE_VERSION = "ala-v1";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const MEDIA_CACHE = `${CACHE_VERSION}-media`;

const SHELL_URLS = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg"];

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const MEDIA_HOSTS = ["media.base44.com", "static.wixstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL_URLS.map((u) =>
          cache.add(new Request(u, { cache: "reload" })).catch(() => {})
        )
      );
      self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.startsWith(CACHE_VERSION))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // POSTs (backend functions) not cached here

  const url = new URL(req.url);

  // Navigation requests: network-first, fall back to cached app shell offline.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(SHELL_CACHE);
          cache.put("/index.html", fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cache = await caches.open(SHELL_CACHE);
          return (
            (await cache.match("/index.html")) ||
            (await cache.match("/")) ||
            Response.error()
          );
        }
      })()
    );
    return;
  }

  // Same-origin built assets (Vite /assets/ in production): stale-while-revalidate.
  const isSameOriginAsset =
    url.origin === self.location.origin && url.pathname.startsWith("/assets/");
  const isFont = FONT_HOSTS.includes(url.hostname);
  const isMedia = MEDIA_HOSTS.includes(url.hostname);

  if (isSameOriginAsset || isFont) {
    event.respondWith(staleWhileRevalidate(req, ASSET_CACHE));
    return;
  }
  if (isMedia) {
    event.respondWith(staleWhileRevalidate(req, MEDIA_CACHE));
    return;
  }
  // All other requests (API/entity calls, backend functions) are not
  // intercepted — they go to the network and fail naturally when offline.
});

// Stale-while-revalidate: serve cache instantly, update in the background.
async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  const network = fetch(req)
    .then((fresh) => {
      if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
      return fresh;
    })
    .catch(() => null);
  return cached || (await network) || Response.error();
}
