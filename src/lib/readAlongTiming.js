import { base44 } from "@/api/base44Client";
import { promoPassToken } from "@/lib/promoPass";

// Fetches cached word-level timings for a book+page+voice+language from the
// getReadAlongTiming backend function. Returns null when no cached timing
// record exists — the reader then plays narration with no word highlighting.
// Timings are returned in seconds ({ word, start, end }) to match the
// reader's existing wordTimings shape.
export async function getReadAlongTiming(bookId, pageIndex, voice, language = "en") {
  if (!bookId || pageIndex == null || !voice) return null;
  // Offline: read pre-cached timings from the offline library.
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    try {
      const { getOfflineTiming } = await import("@/lib/offlineLibrary");
      const cached = await getOfflineTiming(bookId, pageIndex, voice, language);
      if (cached && Array.isArray(cached.wordTimings) && cached.wordTimings.length) {
        return { audioUrl: cached.audioUrl || null, wordTimings: cached.wordTimings };
      }
    } catch {}
    return null;
  }
  try {
    const res = await base44.functions.invoke("getReadAlongTiming", {
      bookId,
      pageIndex,
      voice,
      language,
      // Present only for a browser holding a free-week pass.
      guestPassToken: promoPassToken(),
    });
    const data = res?.data;
    if (!data || !data.found) return null;
    if (!Array.isArray(data.wordTimings) || data.wordTimings.length === 0) return null;
    // `source` is passed through so the reader can tell real read-along timing
    // from server-generated estimates ('estimated_proportional').
    return { audioUrl: data.audioUrl || null, wordTimings: data.wordTimings, source: data.source || null };
  } catch {
    return null;
  }
}