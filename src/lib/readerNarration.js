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

// The narration text split into the spans the page is spoken in — one per sentence,
// each with the absolute character range it occupies in fullText. The page is spoken
// span by span because an utterance's own start and end are reported by every engine,
// while word boundaries — the only progress inside a spoken utterance — are missing on
// some voices and browsers entirely. Without them a pause can only be resumed from the
// page's first word, which makes the pause button behave like a stop button.
export function sentenceSpans(fullText, offsets) {
  const spans = [];
  for (const o of offsets) {
    const last = spans[spans.length - 1];
    if (!last || last.si !== o.si) spans.push({ si: o.si, start: o.start, end: o.end });
    else last.end = o.end;
  }
  for (let i = 0; i < spans.length; i++) {
    // Each span runs to the next one's start, so the sentence keeps its own closing
    // punctuation; the last span runs to the end of the page's text.
    spans[i].end = spans[i + 1] ? spans[i + 1].start : fullText.length;
  }
  return spans;
}