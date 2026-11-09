import { base44 } from "@/api/base44Client";
import { enqueueOfflineOp } from "@/lib/offlineQueue";

// Minutes spent in the read-along reader, kept per child profile per day (one
// ReadingActivity record each). The reader ticks this as pages turn, so a
// parent's weekly summary can say how long each child actually read instead of
// guessing. Fire-and-forget: a failed write never interrupts reading.

function localDay(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const round1 = (n) => Math.round(n * 10) / 10;

export async function logReadingMinutes({ userId, profileId, minutes }) {
  const amount = round1(Number(minutes) || 0);
  if (!userId || amount <= 0) return;
  const day = localDay();
  const profile = profileId || null;
  // No connection: the minutes wait on the device and are added to this same
  // day once the family is back online.
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    await enqueueOfflineOp("activity", { userId, profileId: profile, day, minutes: amount });
    return;
  }
  try {
    const rows = await base44.entities.ReadingActivity.filter({ userId, day });
    const row = (rows || []).find((r) => (r.profileId || null) === profile);
    if (row) {
      await base44.entities.ReadingActivity.update(row.id, {
        minutes: round1((Number(row.minutes) || 0) + amount),
      });
    } else {
      await base44.entities.ReadingActivity.create({
        userId,
        profileId: profile,
        day,
        minutes: amount,
      });
    }
  } catch {
    // A write that could not reach the server is kept for the next connection.
    await enqueueOfflineOp("activity", { userId, profileId: profile, day, minutes: amount });
  }
}