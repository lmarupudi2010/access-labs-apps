import { flatSentences } from "@/lib/readerPages";

// Karaoke highlighting follows real read-along timing only. Server-generated
// proportional estimates ('estimated_proportional') are not read-along timing,
// so a page carrying them plays its narration with no word highlighting.
export function hasRealWordTimings(page) {
  if (!page || !page.wordTimings || !page.wordTimings.length) return false;
  return (
    page.timingSource !== "estimated_proportional" &&
    page.source !== "estimated_proportional"
  );
}

// Pre-compute word character offsets for a page so the Web Speech API
// onboundary event can map charIndex → word span → highlight. This native
// approach removes the dependency on ReadAlong_Timing ingestion for
// word-by-word karaoke highlighting.
export function computeWordOffsets(page) {
  const sentences = flatSentences(page);
  const fullText = sentences.join(" ");
  const offsets = [];
  let charOffset = 0;
  let wordIndex = 0;
  for (let si = 0; si < sentences.length; si++) {
    const words = sentences[si].split(/\s+/).filter(Boolean);
    for (const w of words) {
      offsets.push({ wi: wordIndex, si, start: charOffset, end: charOffset + w.length });
      charOffset += w.length + 1; // +1 for the space between words
      wordIndex++;
    }
  }
  return { fullText, offsets };
}