import { base44 } from "@/api/base44Client";
import { normalizeVoice } from "@/lib/voices";

// Per-user reader preferences (voice, auto-read, rate). Stored in the
// ReaderPreference entity (one record per user via unique userId).
// Guests (no userId) are skipped silently. Voice values are always normalized
// to the five Base44 voices (river/honey/sunny/storm/spark) on read and write.

export async function loadReaderPreference(userId) {
  if (!userId) return null;
  try {
    const list = await base44.entities.ReaderPreference.filter({ userId });
    const pref = list && list[0] ? list[0] : null;
    if (pref && pref.voiceName != null) {
      const normalized = normalizeVoice(pref.voiceName);
      if (normalized !== pref.voiceName) {
        // Best-effort: persist the normalized value back so stored records
        // can never hold a non-whitelist voice.
        try {
          await base44.entities.ReaderPreference.update(pref.id, {
            voiceName: normalized,
          });
        } catch {}
        pref.voiceName = normalized;
      }
    }
    return pref;
  } catch {
    return null;
  }
}

export async function saveReaderPreference(userId, data) {
  if (!userId) return null;
  try {
    const payload = { ...data };
    if (payload.voiceName != null) {
      payload.voiceName = normalizeVoice(payload.voiceName);
    }
    const existing = await base44.entities.ReaderPreference.filter({ userId });
    if (existing && existing[0]) {
      return await base44.entities.ReaderPreference.update(existing[0].id, payload);
    }
    return await base44.entities.ReaderPreference.create({ userId, ...payload });
  } catch {
    return null;
  }
}