// Read by Myself pacing. A page turns itself when the page's own narration
// would have finished, so the text on screen moves at exactly the recorded
// reading pace — the same length Read for Me plays for that page.
//
// The length comes from the page's own data, in this order: the recorded word
// (or sentence) timings, the narration's duration, then a word-count estimate
// for a page with no timing data yet. Nothing here invents a highlight; it only
// decides when the next page is due.

// A calm read-aloud pace for a page with no timing data (about 156 words a
// minute, the rate the narration presets sit around).
const WORDS_PER_SECOND = 2.6;

function parseTimings(value) {
  if (!value) return null;
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function lastEnd(list) {
  if (!Array.isArray(list) || list.length === 0) return 0;
  let end = 0;
  for (const item of list) {
    const value = Number(item?.end);
    if (Number.isFinite(value) && value > end) end = value;
  }
  return end;
}

// The page's words as plain text, whether it was built by the reader
// (paragraphs + sentences) or came straight from getBookReaderContent
// (pageText as HTML).
export function pageWords(page) {
  if (!page) return "";
  if (Array.isArray(page.paragraphs) && page.paragraphs.length > 0) {
    return page.paragraphs
      .map((p) => (p.sentences || []).join(" "))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return String(page.pageText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// How long this page's narration runs, in seconds, at the reader's own pace.
// Zero when the page has nothing to read, so it never auto-turns.
export function pageNarrationSeconds(page, rate = 1) {
  if (!page) return 0;
  const recorded = Math.max(
    lastEnd(parseTimings(page.wordTimings)),
    lastEnd(parseTimings(page.sentenceTimings))
  );
  const audio = Number(page.durationMs) > 0 ? Number(page.durationMs) / 1000 : 0;
  const words = pageWords(page).split(/\s+/).filter(Boolean).length;
  const estimated = words > 0 ? words / WORDS_PER_SECOND : 0;
  const seconds = recorded > 0 ? recorded : audio > 0 ? audio : estimated;
  if (!(seconds > 0)) return 0;
  const speed = Number(rate) > 0 ? Number(rate) : 1;
  return seconds / speed;
}