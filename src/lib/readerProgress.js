// ReadingProgress persistence for the page-by-page reader. Each user only sees
// their own records (ReadingProgress RLS is scoped to userId), so filter({bookId})
// returns only the current user's progress.

import { base44 } from "@/api/base44Client";

export async function getProgress(bookId) {
  try {
    const items = await base44.entities.ReadingProgress.filter({ bookId });
    return items && items[0] ? items[0] : null;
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
      ...payload,
    });
    return created;
  } catch {
    return null;
  }
}