// Offline book library — IndexedDB-backed storage for downloaded book content,
// per-page narration, and timing data. The service worker (sw.js) separately
// caches media.base44.com illustrations and narration audio, so priming those
// URLs during download makes them available offline. Together these let a child
// read or listen to a downloaded book with no connection at all.
//
// Every download records the exact asset URLs it primed and their byte size, so
// a single book can be removed on its own — its record and only its cached
// files — and so the library can show the storage each one takes.

import { buildPagesFromBookPages, flatSentences } from "./readerPages";

const DB_NAME = "access-labs-offline";
const DB_VERSION = 1;
const STORE = "books"; // key: bookId

// How many books one account may keep for offline reading.
export const MAX_OFFLINE_BOOKS = 10;
export const OFFLINE_LIMIT_MESSAGE = `You can download up to ${MAX_OFFLINE_BOOKS} books for offline reading.`;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getRecord(bookId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const r = tx.objectStore(STORE).get(bookId);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  });
}

async function putRecord(bookId, data) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(data, bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteRecord(bookId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function allRecords() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const r = tx.objectStore(STORE).getAll();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => reject(r.error);
  });
}

async function listKeys() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const r = tx.objectStore(STORE).getAllKeys();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => reject(r.error);
  });
}

// A cache this page writes directly, so a download is stored even on a first
// visit where the service worker is not yet controlling the page. The service
// worker falls back to this cache for media it has not seen.
const PRIME_CACHE = "ala-offline-media";

// Fetch an asset and store it, reporting how many bytes it cost. Used while
// online, during a download.
async function primeAsset(url, onBytes) {
  try {
    const res = await fetch(url, { cache: "reload" });
    if (!res || !res.ok) return;
    try {
      if (typeof caches !== "undefined") {
        const cache = await caches.open(PRIME_CACHE);
        await cache.put(url, res.clone());
      }
    } catch {
      /* cache storage unavailable — the service worker's own caching still applies */
    }
    let bytes = Number(res.headers.get("content-length")) || 0;
    if (!bytes) {
      try {
        bytes = (await res.clone().blob()).size;
      } catch {
        bytes = 0;
      }
    }
    if (bytes && onBytes) onBytes(bytes);
  } catch {
    /* an asset that will not fetch simply is not cached */
  }
}

// Remove one book's primed files from the service worker's caches, leaving
// every other download untouched.
async function purgeCachedAssets(urls) {
  if (!urls || !urls.length) return;
  try {
    if (typeof caches === "undefined") return;
    const names = await caches.keys();
    await Promise.all(
      names.map(async (name) => {
        const cache = await caches.open(name);
        await Promise.all(urls.map((u) => cache.delete(u).catch(() => false)));
      })
    );
  } catch {
    /* cache storage unavailable — the record itself is still removed */
  }
}

// Download a book for offline reading. Requires online + entitlement (the
// backend functions enforce access). Pre-generates narration for every page
// and primes the media cache so illustrations + audio play offline.
export async function downloadBookForOffline(bookId, opts = {}) {
  const { voice = "honey", onProgress, title, coverImageUrl } = opts;
  const { base44 } = await import("@/api/base44Client");

  // The per-account cap. Re-downloading a book you already have is allowed:
  // it replaces that book's copy rather than adding another.
  const already = await getRecord(bookId);
  if (!already) {
    const keys = await listKeys();
    if (keys.length >= MAX_OFFLINE_BOOKS) {
      const err = new Error("limit");
      err.code = "limit";
      err.message = OFFLINE_LIMIT_MESSAGE;
      throw err;
    }
  }

  // 1. Entitled content (enforced server-side).
  const contentRes = await base44.functions.invoke("getBookReaderContent", { bookId });
  const content = contentRes?.data;
  if (!content || !content.hasAccess) throw new Error("no_access");

  const cover = (content.book && content.book.coverImageUrl) || coverImageUrl || null;
  const builtPages = buildPagesFromBookPages(content.pages || [], cover);

  const narration = {};
  const timings = {};
  const assetUrls = [];
  let assetBytes = 0;
  const countBytes = (n) => {
    assetBytes += Number(n) || 0;
  };

  for (let i = 0; i < builtPages.length; i++) {
    const page = builtPages[i];
    const pageIndex = page.pageNumber;
    if (pageIndex == null) continue;
    const text = flatSentences(page).join(" ").trim();
    onProgress?.({ stage: "page", page: i + 1, total: builtPages.length });

    // Narration (pre-generate + prime media cache).
    if (text) {
      try {
        const nar = await base44.functions.invoke("generateReadAlongNarration", {
          bookId,
          bookPageId: page.bookPageId || null,
          pageIndex,
          text,
          voiceName: voice,
        });
        const nd = nar?.data || {};
        narration[`${pageIndex}_${voice}_en`] = {
          audioUrl: nd.audioUrl || null,
          wordTimings: nd.wordTimings || null,
          sentenceTimings: nd.sentenceTimings || null,
          durationMs: nd.durationMs || null,
        };
        if (nd.audioUrl) {
          assetUrls.push(nd.audioUrl);
          await primeAsset(nd.audioUrl, countBytes);
        }
      } catch {}
    }

    // Timing data.
    try {
      const tm = await base44.functions.invoke("getReadAlongTiming", { bookId, pageIndex, voice });
      if (tm?.data?.found) timings[`${pageIndex}_${voice}_en`] = tm.data;
    } catch {}

    // Prime illustration media cache.
    if (page.illustrationUrl) {
      assetUrls.push(page.illustrationUrl);
      await primeAsset(page.illustrationUrl, countBytes);
    }
  }

  const record = {
    bookId,
    content,
    narration,
    timings,
    voice,
    title: title || (content.book && content.book.title) || already?.title || "Downloaded book",
    coverImageUrl: cover,
    downloadedAt: new Date().toISOString(),
    assetUrls: Array.from(new Set(assetUrls)),
    sizeBytes: assetBytes,
  };
  await putRecord(bookId, record);

  onProgress?.({ stage: "done", page: builtPages.length, total: builtPages.length });
  return { ok: true, pages: builtPages.length, sizeBytes: assetBytes };
}

export async function isBookDownloaded(bookId) {
  if (!bookId) return false;
  try {
    return !!(await getRecord(bookId));
  } catch {
    return false;
  }
}

// Remove one book: its stored copy and only the files it primed. A file another
// downloaded book also uses (a shared cover, say) is left in place.
export async function removeBookFromOffline(bookId) {
  try {
    const rec = await getRecord(bookId);
    await deleteRecord(bookId);
    if (!rec?.assetUrls) return;
    const others = (await allRecords()).filter((r) => r.bookId !== bookId);
    const stillUsed = new Set();
    others.forEach((r) => (r.assetUrls || []).forEach((u) => stillUsed.add(u)));
    const removable = rec.assetUrls.filter((u) => !stillUsed.has(u));
    await purgeCachedAssets(removable);
  } catch {}
}

export async function listDownloadedBooks() {
  try {
    return await listKeys();
  } catch {
    return [];
  }
}

// What is downloaded, with the title, size and date of each and the total.
export async function listDownloads() {
  try {
    const records = await allRecords();
    const downloads = records
      .map((r) => ({
        bookId: r.bookId,
        title: r.title || (r.content?.book && r.content.book.title) || "Downloaded book",
        coverImageUrl: r.coverImageUrl || null,
        sizeBytes: Number(r.sizeBytes) || 0,
        downloadedAt: r.downloadedAt || null,
      }))
      .sort((a, b) => String(b.downloadedAt || "").localeCompare(String(a.downloadedAt || "")));
    return {
      downloads,
      totalBytes: downloads.reduce((sum, d) => sum + d.sizeBytes, 0),
      count: downloads.length,
      max: MAX_OFFLINE_BOOKS,
    };
  } catch {
    return { downloads: [], totalBytes: 0, count: 0, max: MAX_OFFLINE_BOOKS };
  }
}

// Storage used by this app: the browser's own estimate where it exists (which
// includes the app shell and media caches), falling back to the sum of the
// downloads' own recorded sizes.
export async function getOfflineStorage() {
  let usage = null;
  let quota = null;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      usage = Number(est.usage) || 0;
      quota = Number(est.quota) || 0;
    }
  } catch {}
  if (usage == null) {
    const { totalBytes } = await listDownloads();
    usage = totalBytes;
  }
  return { usage, quota };
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export async function getOfflineContent(bookId) {
  try {
    const rec = await getRecord(bookId);
    return rec?.content || null;
  } catch {
    return null;
  }
}

export async function getOfflineNarration(bookId, pageIndex, voice, language = "en") {
  if (!bookId || pageIndex == null || !voice) return null;
  try {
    const rec = await getRecord(bookId);
    if (!rec) return null;
    // New language-suffixed key, with fallback to the pre-language key format
    // so existing offline downloads still resolve after the Hindi pilot change.
    return rec.narration[`${pageIndex}_${voice}_${language}`] || rec.narration[`${pageIndex}_${voice}`] || null;
  } catch {
    return null;
  }
}

export async function getOfflineTiming(bookId, pageIndex, voice, language = "en") {
  if (!bookId || pageIndex == null || !voice) return null;
  try {
    const rec = await getRecord(bookId);
    if (!rec) return null;
    return rec.timings[`${pageIndex}_${voice}_${language}`] || rec.timings[`${pageIndex}_${voice}`] || null;
  } catch {
    return null;
  }
}