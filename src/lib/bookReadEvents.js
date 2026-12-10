// Popularity signals for books ("Story Reads"). Real reader activity only:
// one "read_open" per book per browser session (never per page turn) and one
// "read_complete" when the story is finished. Signed-in readers only —
// anonymous sessions are skipped silently rather than erroring, and a failed
// write must never block or break the reader.

import { base44 } from "@/api/base44Client";

const SESSION_PREFIX = "bookReadEvent:";

// True when this browser session already logged the same event for the book.
// Falls back to "already logged" so a storage-restricted browser cannot spam.
function hasLogged(key) {
  try {
    return !!sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
  } catch {
    return true;
  }
}

// Remember a logged event. Called only after the write actually succeeded, so a
// failed write never blocks the next attempt in the same session.
function markLogged(key) {
  try {
    sessionStorage.setItem(`${SESSION_PREFIX}${key}`, "1");
  } catch {
    /* storage unavailable — nothing to record */
  }
}

// Fire-and-forget. Skips anonymous sessions and duplicate session events.
export function logBookReadEvent({ bookId, userId, eventType, source, language }) {
  if (!bookId || !userId || !eventType) return;
  const key = `${bookId}:${eventType}`;
  if (hasLogged(key)) return;
  try {
    Promise.resolve(
      base44.entities.BookReadEvent.create({
        bookId,
        userId,
        eventType,
        source,
        language: language || undefined,
      })
    )
      .then(() => markLogged(key))
      .catch((err) => {
        console.warn("BookReadEvent write failed", err);
      });
  } catch (err) {
    console.warn("BookReadEvent write failed", err);
  }
}

// Real count of times this book has been opened. The read events themselves are
// private (the reader who created them, and admins), so the public figure comes
// from a server-side count and no event records reach the browser. Returns 0
// when the count cannot be read, so callers can hide the counter instead of
// showing a guess.
export async function getBookReadCount(bookId) {
  if (!bookId) return 0;
  try {
    const response = await base44.functions.invoke("bookReadCount", { bookId });
    const total = Number(response?.data?.count);
    return Number.isFinite(total) && total > 0 ? total : 0;
  } catch {
    return 0;
  }
}

// "1,254 reads" / "1 read"
export function formatReads(count) {
  return `${Number(count).toLocaleString()} ${count === 1 ? "read" : "reads"}`;
}