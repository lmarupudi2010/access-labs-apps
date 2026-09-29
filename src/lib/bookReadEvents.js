// Popularity signals for books ("Story Reads"). Real reader activity only:
// one "read_open" per book per browser session (never per page turn) and one
// "read_complete" when the story is finished. Signed-in readers only —
// anonymous sessions are skipped silently rather than erroring, and a failed
// write must never block or break the reader.

import { base44 } from "@/api/base44Client";

const SESSION_PREFIX = "bookReadEvent:";

// True when this browser session already logged the same event for the book.
// Falls back to "already logged" so a storage-restricted browser cannot spam.
function alreadyLogged(key) {
  try {
    const storageKey = `${SESSION_PREFIX}${key}`;
    if (sessionStorage.getItem(storageKey)) return true;
    sessionStorage.setItem(storageKey, "1");
    return false;
  } catch {
    return true;
  }
}

// Fire-and-forget. Skips anonymous sessions and duplicate session events.
export function logBookReadEvent({ bookId, userId, eventType, source, language }) {
  if (!bookId || !userId || !eventType) return;
  if (alreadyLogged(`${bookId}:${eventType}`)) return;
  try {
    Promise.resolve(
      base44.entities.BookReadEvent.create({
        bookId,
        userId,
        eventType,
        source,
        language: language || undefined,
      })
    ).catch(() => {});
  } catch {
    /* never let a logging failure reach the reader */
  }
}

// Real count of times this book has been opened. Returns 0 when the count
// cannot be read, so callers can hide the counter instead of showing a guess.
export async function getBookReadCount(bookId) {
  if (!bookId) return 0;
  try {
    const total = await base44.entities.BookReadEvent.count({
      bookId,
      eventType: "read_open",
    });
    return Number.isFinite(total) && total > 0 ? total : 0;
  } catch {
    return 0;
  }
}

// "1,254 reads" / "1 read"
export function formatReads(count) {
  return `${Number(count).toLocaleString()} ${count === 1 ? "read" : "reads"}`;
}