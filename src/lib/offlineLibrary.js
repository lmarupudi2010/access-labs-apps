// Offline book library — IndexedDB-backed storage for downloaded book content,
// per-page narration, and timing data. The service worker (sw.js) separately
// caches media.base44.com illustrations and narration audio via stale-while-
// revalidate, so priming those URLs during download makes them available
// offline. Together these let a child read a downloaded book with full karaoke
// narration and highlighting while offline.

import { buildPagesFromBookPages, flatSentences } from "./readerPages";

const DB_NAME = "access-labs-offline";
const DB_VERSION = 1;
const STORE = "books"; // key: bookId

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

async function listKeys() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const r = tx.objectStore(STORE).getAllKeys();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => reject(r.error);
  });
}

// Download a book for offline reading. Requires online + entitlement (the
// backend functions enforce access). Pre-generates narration for every page
// and primes the media cache so illustrations + audio play offline.
export async function downloadBookForOffline(bookId, opts = {}) {
  const { voice = "honey", onProgress } = opts;
  const { base44 } = await import("@/api/base44Client");

  // 1. Entitled content (enforced server-side).
  const contentRes = await base44.functions.invoke("getBookReaderContent", { bookId });
  const content = contentRes?.data;
  if (!content || !content.hasAccess) throw new Error("no_access");

  const cover = (content.book && content.book.coverImageUrl) || null;
  const builtPages = buildPagesFromBookPages(content.pages || [], cover);

  const narration = {};
  const timings = {};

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
          try { await fetch(nd.audioUrl); } catch {} // prime SW media cache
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
      try { await fetch(page.illustrationUrl); } catch {}
    }
  }

  await putRecord(bookId, {
    bookId,
    content,
    narration,
    timings,
    voice,
    downloadedAt: new Date().toISOString(),
  });

  onProgress?.({ stage: "done", page: builtPages.length, total: builtPages.length });
  return { ok: true, pages: builtPages.length };
}

export async function isBookDownloaded(bookId) {
  if (!bookId) return false;
  try {
    return !!(await getRecord(bookId));
  } catch {
    return false;
  }
}

export async function removeBookFromOffline(bookId) {
  try {
    await deleteRecord(bookId);
  } catch {}
}

export async function listDownloadedBooks() {
  try {
    return await listKeys();
  } catch {
    return [];
  }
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