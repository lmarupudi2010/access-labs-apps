// Access Labs Apps — service worker
// App-shell precache + runtime caching for the pages families use most (home,
// library, printables, safety corner and any book page they open), static
// assets, fonts and media (illustrations + narration audio). Entitlement checks
// (verifyBookAccess) and other backend functions are POSTs the SW does not
// intercept — when offline, the app's offlineLibrary (IndexedDB) serves
// downloaded content/narration/timings.

const CACHE_VERSION = "ala-v2";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const MEDIA_CACHE = `${CACHE_VERSION}-media`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;

const OFFLINE_ROUTES = ["/", "/books", "/Catalog/Printables", "/safety", "/manifest.webmanifest", "/icon.svg"];

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const MEDIA_HOSTS = ["media.base44.com", "static.wixstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        OFFLINE_ROUTES.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => {}))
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
        keys.filter((k) => !k.startsWith(CACHE_VERSION)).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // POSTs (backend functions) not cached here

  const url = new URL(req.url);

  // Navigations: network-first, then the exact page that was visited, then the
  // cached app shell — so recently opened book, guide and series pages work
  // offline.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGE_CACHE);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put(req, fresh.clone()).catch(() => {});
            const shell = await caches.open(SHELL_CACHE);
            shell.put("/", fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cachedPage = await cache.match(req);
          if (cachedPage) return cachedPage;
          const shell = await caches.open(SHELL_CACHE);
          return (await shell.match(req)) || (await shell.match("/")) || (await shell.match("/books")) || Response.error();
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
