// Everything a child does with no connection — minutes read and answers to a
// story check — waits here instead of being lost. Each action is replayed once
// the device is back online, in the order it happened, and removed only after
// the server has accepted it.

import { base44 } from "@/api/base44Client";

const DB_NAME = "access-labs-offline-queue";
const DB_VERSION = 1;
const STORE = "queue";

const round1 = (n) => Math.round(n * 10) / 10;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addItem(item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function allItems() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const r = tx.objectStore(STORE).getAll();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => reject(r.error);
  });
}

async function removeItem(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Waiting work never interrupts reading: a queue that cannot be written simply
// means that action is skipped.
export async function enqueueOfflineOp(kind, payload) {
  try {
    await addItem({ kind, payload, createdAt: new Date().toISOString() });
  } catch {
    /* storage unavailable */
  }
}

export async function pendingOfflineCount() {
  try {
    return (await allItems()).length;
  } catch {
    return 0;
  }
}

async function sendActivity(p) {
  const day = p.day;
  const profile = p.profileId || null;
  const rows = await base44.entities.ReadingActivity.filter({ userId: p.userId, day });
  const row = (rows || []).find((r) => (r.profileId || null) === profile);
  if (row) {
    await base44.entities.ReadingActivity.update(row.id, {
      minutes: round1((Number(row.minutes) || 0) + p.minutes),
    });
  } else {
    await base44.entities.ReadingActivity.create({
      userId: p.userId,
      profileId: profile,
      day,
      minutes: p.minutes,
    });
  }
}

async function sendQuiz(p) {
  await base44.functions.invoke("bookCheck", {
    action: "submit",
    bookId: p.bookId,
    profileId: p.profileId || null,
    classroomStudentId: p.classroomStudentId || null,
    answers: p.answers || [],
    fluency: p.fluency || null,
  });
}

// Replay every waiting action. A failure stops the run while the device is
// offline; anything still queued is retried on the next connection.
export async function flushOfflineQueue() {
  let sent = 0;
  let failed = 0;
  try {
    const items = (await allItems()).sort((a, b) => (a.id || 0) - (b.id || 0));
    for (const item of items) {
      try {
        if (item.kind === "activity") await sendActivity(item.payload);
        else if (item.kind === "quiz") await sendQuiz(item.payload);
        await removeItem(item.id);
        sent += 1;
      } catch {
        failed += 1;
        if (typeof navigator !== "undefined" && !navigator.onLine) break;
      }
    }
  } catch {
    /* nothing queued, or storage unavailable */
  }
  return { sent, failed };
}