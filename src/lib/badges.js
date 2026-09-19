// Automatic badge awarding for reading completion. Runs client-side: both
// FinishedBook and Badge are user-scoped via RLS, so the signed-in user creates
// their own records. awardCompletionBadge is idempotent — safe to call on
// every completion (re-reads, manual "Mark as Finished", etc.) without
// creating duplicates.

import { base44 } from "@/api/base44Client";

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
export async function awardCompletionBadge(bookId, userId) {
  if (!bookId || !userId) return { newlyEarned: [], totalCount: 0 };
  try {
    // 1. Per-book completion badge — idempotent.
    const existing = await base44.entities.FinishedBook.filter({ bookId });
    if (!existing || existing.length === 0) {
      await base44.entities.FinishedBook.create({
        bookId,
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