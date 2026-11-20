// ReadingProgress persistence for the page-by-page reader. Each user only sees
// their own records (ReadingProgress RLS is scoped to userId), so filter({bookId})
// returns only the current user's progress.

import { base44 } from "@/api/base44Client";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { logReadingMinutes } from "@/lib/readingActivity";
import { getClassroomSession } from "@/lib/classroomSession";
import { recordLocalProgress } from "@/lib/localProgress";

// Time in the reader, counted between progress saves (a save happens on every
// page turn). Only time with the reader actually on screen is counted, and a
// single gap is capped so a reader left open overnight cannot invent hours of
// reading.
const MIN_TICK_MS = 45000;
const MAX_TICK_MIN = 15;
let lastTickAt = Date.now();

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    lastTickAt = Date.now();
  });
}

function trackMinutes(userId) {
  const now = Date.now();
  const elapsed = now - lastTickAt;
  lastTickAt = now;
  if (elapsed < MIN_TICK_MS) return;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
  const minutes = Math.min(MAX_TICK_MIN, Math.round((elapsed / 60000) * 10) / 10);
  if (minutes <= 0) return;
  logReadingMinutes({ userId, profileId: getActiveProfileId() || null, minutes });
}

// Progress belongs to whichever profile is reading: the parent's own records
// carry no profileId, a child profile's carry its id, so the two histories never
// mix. getProgress/saveProgress resolve the active profile themselves, which
// keeps every caller unchanged.
// Two page turns can save at the same moment, which leaves a book with more than
// one record. The furthest reading always wins: finished first, then the higher
// percentage, then the later page, then the most recent read. Everything that
// shows or resumes progress works from this one rule, so a reader never sees a
// book they are half way through sitting at 0%.
function furthest(current, candidate) {
  if (!current) return candidate;
  if (!candidate) return current;
  const doneCurrent = current.completedAt ? 1 : 0;
  const doneCandidate = candidate.completedAt ? 1 : 0;
  if (doneCurrent !== doneCandidate) return doneCurrent > doneCandidate ? current : candidate;
  const pctCurrent = current.completionPct || 0;
  const pctCandidate = candidate.completionPct || 0;
  if (pctCurrent !== pctCandidate) return pctCurrent > pctCandidate ? current : candidate;
  const pageCurrent = current.highestPage || current.currentPage || 0;
  const pageCandidate = candidate.highestPage || candidate.currentPage || 0;
  if (pageCurrent !== pageCandidate) return pageCurrent > pageCandidate ? current : candidate;
  return new Date(candidate.lastReadAt || 0) > new Date(current.lastReadAt || 0) ? candidate : current;
}

// One row per book, holding the furthest reading of it.
export function mergeProgress(rows) {
  const byBook = new Map();
  for (const row of rows || []) {
    if (!row || !row.bookId) continue;
    byBook.set(row.bookId, furthest(byBook.get(row.bookId), row));
  }
  return [...byBook.values()];
}

export async function getProgress(bookId) {
  try {
    const items = await base44.entities.ReadingProgress.filter({ bookId });
    const list = items || [];
    const activeId = getActiveProfileId() || null;
    // Only this reader's own reading (the parent's, or the active child's).
    const mine = list.filter((r) => (r.profileId || null) === activeId);
    return mine.reduce((best, row) => furthest(best, row), null);
  } catch {
    return null;
  }
}

// The reader's email is written on the progress row so the My Library list can
// show it without a lookup. It is fetched once per session and then remembered.
let cachedEmail = null;

export function rememberProgressEmail(email) {
  if (email) cachedEmail = email;
}

async function currentEmail() {
  if (cachedEmail) return cachedEmail;
  try {
    const me = await base44.auth.me();
    cachedEmail = me?.email || null;
  } catch {
    cachedEmail = null;
  }
  return cachedEmail;
}

export async function saveProgress({
  bookId,
  bookSlug,
  userId,
  page,
  highestPage,
  total,
  completed,
}) {
  if (!bookId) return null;
  const now = new Date().toISOString();
  const completionPct = total > 0 ? Math.round((page / total) * 100) : 0;
  // The same reading is always mirrored on this device, so a visitor who has not
  // signed in still sees where they got to the next time they open the shelf.
  recordLocalProgress({
    book_id: bookId,
    book_slug: bookSlug || null,
    last_page: page,
    total_pages: total || 0,
    percent: completed ? 100 : completionPct,
    last_read_at: now,
  });
  if (!userId) return null;
  trackMinutes(userId);
  try {
    const existing = await getProgress(bookId);
    const email = await currentEmail();
    const payload = {
      currentPage: page,
      highestPage: Math.max(existing?.highestPage || 0, highestPage || 0, page),
      completionPct: completed ? 100 : completionPct,
      lastReadAt: now,
      startedAt: existing?.startedAt || now,
      completedAt: completed ? now : existing?.completedAt || null,
      // The same reading in the plain field names the My Library page reads.
      book_id: bookId,
      book_slug: bookSlug || existing?.book_slug || null,
      last_page: page,
      total_pages: total || existing?.total_pages || 0,
      percent: completed ? 100 : completionPct,
      last_read_at: now,
      user_email: email || existing?.user_email || null,
    };
    if (existing) {
      const updated = await base44.entities.ReadingProgress.update(
        existing.id,
        payload
      );
      return { ...existing, ...payload, id: existing.id, ...(updated || {}) };
    }
    const created = await base44.entities.ReadingProgress.create({
      bookId,
      userId,
      profileId: getActiveProfileId() || null,
      // When the reading happens in a class the teacher set up, the record is
      // credited to that student so their report is built from real activity.
      classroomStudentId: getClassroomSession()?.studentId || null,
      ...payload,
    });
    return created;
  } catch {
    return null;
  }
}