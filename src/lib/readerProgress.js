// ReadingProgress persistence for the page-by-page reader. Each user only sees
// their own records (ReadingProgress RLS is scoped to userId), so filter({bookId})
// returns only the current user's progress.

import { base44 } from "@/api/base44Client";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { logReadingMinutes } from "@/lib/readingActivity";
import { getClassroomSession } from "@/lib/classroomSession";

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
export async function getProgress(bookId) {
  try {
    const items = await base44.entities.ReadingProgress.filter({ bookId });
    const list = items || [];
    const activeId = getActiveProfileId() || null;
    return list.find((r) => (r.profileId || null) === activeId) || null;
  } catch {
    return null;
  }
}

export async function saveProgress({
  bookId,
  userId,
  page,
  highestPage,
  total,
  completed,
}) {
  if (!bookId || !userId) return null;
  trackMinutes(userId);
  try {
    const existing = await getProgress(bookId);
    const now = new Date().toISOString();
    const completionPct = total > 0 ? Math.round((page / total) * 100) : 0;
    const payload = {
      currentPage: page,
      highestPage: Math.max(existing?.highestPage || 0, highestPage || 0, page),
      completionPct: completed ? 100 : completionPct,
      lastReadAt: now,
      startedAt: existing?.startedAt || now,
      completedAt: completed ? now : existing?.completedAt || null,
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