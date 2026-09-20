import { base44 } from "@/api/base44Client";

// Per-user reader preferences (voice, auto-read, rate). Stored in the
// ReaderPreference entity (one record per user via unique userId).
// Guests (no userId) are skipped silently.

export async function loadReaderPreference(userId) {
  if (!userId) return null;
  try {
    const list = await base44.entities.ReaderPreference.filter({ userId });
    return list && list[0] ? list[0] : null;
  } catch {
    return null;
  }
}

export async function saveReaderPreference(userId, data) {
  if (!userId) return null;
  try {
    const existing = await base44.entities.ReaderPreference.filter({ userId });
    if (existing && existing[0]) {
      return await base44.entities.ReaderPreference.update(existing[0].id, data);
    }
    return await base44.entities.ReaderPreference.create({ userId, ...data });
  } catch {
    return null;
  }
}