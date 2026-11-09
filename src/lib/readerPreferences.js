import { base44 } from "@/api/base44Client";
import { normalizeVoice } from "@/lib/voices";
import { speedForRate, speedRate } from "@/lib/readerSpeeds";

// Reader preferences, one record per account per child profile. A child's
// settings (typeface, spacing, highlights, tint, page turning, captions) are
// stored against their ReaderProfile id, so they follow that child from device
// to device instead of sticking to one browser. Guests (no userId) are skipped
// silently. Voice values are always normalized to the five Base44 voices
// (river/honey/sunny/storm/spark) on read and write.

function sameProfile(record, profileId) {
  return (record?.profileId || null) === (profileId || null);
}

async function findPreference(userId, profileId) {
  const list = await base44.entities.ReaderPreference.filter({ userId });
  const rows = Array.isArray(list) ? list : list?.items || [];
  return rows.find((r) => sameProfile(r, profileId)) || null;
}

export async function loadReaderPreference(userId, profileId = null) {
  if (!userId) return null;
  try {
    const pref = await findPreference(userId, profileId);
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
    // Only the three canonical paces are ever stored. A record holding an older
    // rate (0.75, 0.9, 1.1) is moved onto the nearest pace once, so the control
    // can always show a selected button.
    if (pref && typeof pref.rate === "number") {
      const canonical = speedRate(speedForRate(pref.rate));
      if (canonical !== pref.rate) {
        try {
          await base44.entities.ReaderPreference.update(pref.id, { rate: canonical });
        } catch {}
        pref.rate = canonical;
      }
    }
    return pref;
  } catch {
    return null;
  }
}

export async function saveReaderPreference(userId, data, profileId = null) {
  if (!userId) return null;
  try {
    const payload = { ...data };
    if (payload.voiceName != null) {
      payload.voiceName = normalizeVoice(payload.voiceName);
    }
    const existing = await findPreference(userId, profileId);
    if (existing) {
      return await base44.entities.ReaderPreference.update(existing.id, payload);
    }
    return await base44.entities.ReaderPreference.create({
      userId,
      ...(profileId ? { profileId } : {}),
      ...payload,
    });
  } catch {
    return null;
  }
}