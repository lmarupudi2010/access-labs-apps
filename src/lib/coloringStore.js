// Keeps a child's colors on this device, one picture per page of a book.
// They used to go in localStorage, which is full after a few books and then
// forgets every new picture without a word. IndexedDB has room for hundreds.

const DB = "alabs-coloring";
const STORE = "pages";
const memory = new Map();
const waiting = new Map();
let opening = null;

// The old names did not tell a sample or a book's first part from the book.
const legacyKey = (key) => `alabs-color:${key.replace(/-(sample|part-1):/, ":")}`;

export function coloringKey(slug, pageNumber) {
  return `${slug || "page"}:${pageNumber || 1}`;
}

function openStore() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        request.result.onclose = () => { opening = null; };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("blocked"));
    });
    opening.catch(() => { opening = null; });
  }
  return opening;
}

async function run(mode, act) {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = act(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function dropLegacy(key) {
  try {
    window.localStorage.removeItem(legacyKey(key));
  } catch { /* a blocked store has nothing to drop */ }
}

async function readLegacy(key) {
  try {
    const value = window.localStorage.getItem(legacyKey(key));
    return value ? await (await fetch(value)).blob() : null;
  } catch {
    return null;
  }
}

export async function readColoring(key) {
  await waiting.get(key);
  if (memory.has(key)) return memory.get(key);
  const kept = await run("readonly", (store) => store.get(key)).catch(() => null);
  if (kept?.bytes) return new Blob([kept.bytes], { type: "image/png" });
  return readLegacy(key);
}

// `picture` is a PNG blob, a promise of one, or null to forget the page. Writes
// for one page happen in order, and a read waits for the last one.
export function writeColoring(key, picture) {
  const before = waiting.get(key) || Promise.resolve();
  const job = before
    .then(() => picture)
    .then(async (blob) => {
      memory.set(key, blob || null);
      if (blob) {
        // Bytes, not a Blob: older iPads cannot keep a Blob in IndexedDB.
        const bytes = await new Response(blob).arrayBuffer();
        await run("readwrite", (store) => store.put({ bytes, savedAt: Date.now() }, key));
      } else {
        await run("readwrite", (store) => store.delete(key));
      }
      dropLegacy(key);
      memory.delete(key);
    })
    .catch(() => { /* kept in memory for this visit */ })
    .finally(() => {
      if (waiting.get(key) === job) waiting.delete(key);
    });
  waiting.set(key, job);
  return job;
}
