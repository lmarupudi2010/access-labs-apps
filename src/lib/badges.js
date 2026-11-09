// Automatic badge awarding for reading completion. Runs client-side: both
// FinishedBook and Badge are user-scoped via RLS, so the signed-in user creates
// their own records. awardCompletionBadge is idempotent — safe to call on
// every completion (re-reads, manual "Mark as Finished", etc.) without
// creating duplicates.

import { base44 } from "@/api/base44Client";
import { getClassroomSession } from "@/lib/classroomSession";

// Count-based milestone badges. threshold = number of finished stories needed.
export const MILESTONES = [
  { type: "first_book", threshold: 1, name: "First Story Finished", iconKey: "Sparkles", description: "You finished your very first story!" },
  { type: "books_5", threshold: 5, name: "Bookworm", iconKey: "BookOpen", description: "5 stories finished — you're on a roll!" },
  { type: "books_10", threshold: 10, name: "Avid Reader", iconKey: "Library", description: "10 stories finished. Amazing work!" },
  { type: "books_25", threshold: 25, name: "Story Explorer", iconKey: "Compass", description: "25 stories finished. Incredible!" },
  { type: "books_50", threshold: 50, name: "Library Legend", iconKey: "Crown", description: "50 stories finished. You're a legend!" },
];

// Awards the per-book completion badge (FinishedBook) and any newly-earned
// milestone badges. Returns the milestones earned by THIS call (for celebration).
export async function awardCompletionBadge(bookId, userId, profileId = null) {
  if (!bookId || !userId) return { newlyEarned: [], totalCount: 0 };
  try {
    // 1. Per-book completion badge — idempotent, and written against the profile
    // that is reading (null for the parent's own reading).
    const existing = await base44.entities.FinishedBook.filter(
      profileId ? { bookId, profileId } : { bookId }
    );
    if (!existing || existing.length === 0) {
      await base44.entities.FinishedBook.create({
        bookId,
        profileId: profileId || null,
        classroomStudentId: getClassroomSession()?.studentId || null,
        finishedDate: new Date().toISOString().slice(0, 10),
      });
    }
    // 2. Milestone badges based on total finished count.
    const all = await base44.entities.FinishedBook.filter({});
    const totalCount = (all || []).length;
    const earned = await base44.entities.Badge.filter({ userId });
    const earnedTypes = new Set((earned || []).map((b) => b.badgeType));
    const newlyEarned = [];
    for (const m of MILESTONES) {
      if (totalCount >= m.threshold && !earnedTypes.has(m.type)) {
        try {
          const created = await base44.entities.Badge.create({
            userId,
            badgeType: m.type,
            name: m.name,
            description: m.description,
            iconKey: m.iconKey,
            earnedAt: new Date().toISOString(),
          });
          newlyEarned.push({ ...m, id: created.id });
        } catch {
          /* ignore individual milestone errors */
        }
      }
    }
    return { newlyEarned, totalCount };
  } catch {
    return { newlyEarned: [], totalCount: 0 };
  }
}

// Loads all badge/progress data for the Progress page in one pass.
export async function getBadgeStats() {
  const [finished, badges] = await Promise.all([
    base44.entities.FinishedBook.filter({}),
    base44.entities.Badge.filter({}),
  ]);
  const totalCount = (finished || []).length;
  const earnedTypes = new Set((badges || []).map((b) => b.badgeType));
  const nextMilestone = MILESTONES.find((m) => !earnedTypes.has(m.type));
  return {
    finished: finished || [],
    totalCount,
    badges: badges || [],
    earnedTypes,
    nextMilestone,
    allMilestones: MILESTONES,
  };
}

// Computes the current reading streak (consecutive days with at least one
// finished story, counting back from today). Uses FinishedBook.finishedDate
// or created_date as the completion date.
export function computeReadingStreak(finishedBooks = []) {
  if (!finishedBooks || finishedBooks.length === 0) return { current: 0, longest: 0 };
  const dates = new Set();
  for (const f of finishedBooks) {
    const d = (f.finishedDate || f.created_date || "").slice(0, 10);
    if (d) dates.add(d);
  }
  if (dates.size === 0) return { current: 0, longest: 0 };
  const sorted = [...dates].sort();
  // Current streak: count back from today
  let current = 0;
  const today = new Date();
  const fmt = (dt) => dt.toISOString().slice(0, 10);
  let cursor = new Date(today);
  // Allow today OR yesterday to start the streak (so a streak isn't broken
  // if the child hasn't read yet today).
  if (!dates.has(fmt(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!dates.has(fmt(cursor))) return { current: 0, longest: computeLongestStreak(sorted) };
  }
  while (dates.has(fmt(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { current, longest: computeLongestStreak(sorted) };
}

function computeLongestStreak(sortedDates) {
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const d of sortedDates) {
    if (prev) {
      const diff = Math.round((new Date(d) - new Date(prev)) / 86400000);
      if (diff === 1) run++;
      else run = 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }
  return longest;
}