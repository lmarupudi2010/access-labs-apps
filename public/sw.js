// Access Labs Apps — service worker
// App-shell precache + runtime caching so the home page, the library and any
// book page a visitor has already opened keep working offline. Navigation
// responses are stored per URL, so a page someone read this morning is still
// there on the train home. Entitlement checks (verifyBookAccess) and other
// backend functions are POSTs that the SW does not intercept — they are always
// network when online, and the app's offlineLibrary (IndexedDB) serves cached
// content/narration/timings when offline.

const CACHE_VERSION = "ala-v4";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const MEDIA_CACHE = `${CACHE_VERSION}-media`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
// Media a downloaded book stored straight from the page (offlineLibrary). It
// belongs to the reader, not to a release, so a new version never deletes it.
const PRIME_CACHE = "ala-offline-media";

// Routes worth having ready before the first visit.
const SHELL_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/books",
  "/guides",
  "/safety",
  "/Catalog/Printables",
];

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
          .filter((k) => k !== PRIME_CACHE && !k.startsWith(CACHE_VERSION))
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

  // Navigation: network-first, then this exact page from cache (recently read
  // book pages), then the app shell.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const pageCache = await caches.open(PAGE_CACHE);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) pageCache.put(req, fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cachedPage = await pageCache.match(req);
          if (cachedPage) return cachedPage;
          const shell = await caches.open(SHELL_CACHE);
          return (
            (await shell.match("/index.html")) ||
            (await shell.match("/")) ||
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
    event.respondWith(mediaResponse(req));
    return;
  }
  // All other requests (API/entity calls, backend functions) are not
  // intercepted — they go to the network and fail naturally when offline.
});

// Media: cache first, so a downloaded book renders with no network. A miss goes
// to the network, then to any cache the page itself filled (offlineLibrary
// stores a book's files directly, which is why this is not just one cache).
async function mediaResponse(req) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(req);
  if (cached) {
    fetch(req)
      .then((fresh) => {
        if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
      })
      .catch(() => {});
    return cached;
  }
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
    return fresh;
  } catch {
    return (await caches.match(req)) || Response.error();
  }
}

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
