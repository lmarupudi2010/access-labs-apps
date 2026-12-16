// Section openings for a long book's contents menu.
//
// An extracted PDF page carries no structure, so a section is recognised only
// from the FIRST paragraph of a page, and only when that paragraph has the exact
// shape of a heading: "Chapter 12: ...", "అధ్యాయం 12: ...", "Part Three",
// "భాగం 2", "Appendix B", "అనుబంధం B", or a front/back-matter line that is
// nothing but its own name ("Introduction", "పరిచయం"). A paragraph further down
// a page can never open a section, and a sentence that merely begins with
// "Chapter" or "అధ్యాయం" (for example "అధ్యాయం 2కు ముందు …" or
// "అధ్యాయం 4లో …") is not a heading.

const TELUGU_CHAPTER = /^అధ్యాయం\s*\d+\s*:/;
const CHAPTER = /^Chapter\s*\d+\s*:/;
const TELUGU_PART = /^భాగం\s*\d+/;
const PART = /^Part\s+[A-Za-z]+/;
const APPENDIX = /^(?:అనుబంధం\s*[A-Z](?:\s|$)|Appendix\s+[A-Z](?:\s|$))/;

// Front and back matter that is written as a single line and nothing else.
const EXACT_MARKERS = new Set([
  "ముగింపు",
  "ఉపోద్ఘాతం",
  "పరిచయం",
  "పుస్తక పరిచయం",
  "Afterword",
  "Foreword",
  "Introduction",
  "Preface",
]);

const SMALL_WORDS = new Set(["and", "or", "of", "the", "to", "for", "in", "a", "an", "at", "on", "with"]);

// "PART FIVE: OPTIMIZATION AND LONGEVITY" reads badly in a contents list.
function titleish(text) {
  return String(text).toLowerCase().replace(/[a-z0-9][a-z0-9'’\-]*/gi, (word, offset) =>
    offset > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)
  );
}

// The label a page's opening paragraph gives, or null when it is not a heading.
function headingLabel(text) {
  const line = String(text || "").trim();
  if (!line) return null;
  if (EXACT_MARKERS.has(line)) return line;
  if (TELUGU_CHAPTER.test(line) || CHAPTER.test(line)) return line;
  if (PART.test(line) || TELUGU_PART.test(line)) return titleish(line);
  if (APPENDIX.test(line)) return line;
  return null;
}

// The same heading can appear on two pages: a part teased at the end of the
// previous chapter, and the page the part really opens on. The plain heading
// (no parenthetical) that sits highest on its page wins.
function better(a, b) {
  const aParen = a.label.includes("(");
  const bParen = b.label.includes("(");
  if (aParen !== bParen) return !aParen;
  if (a.at !== b.at) return a.at < b.at;
  return a.index < b.index;
}

export function chapterOpenings(pages) {
  const found = new Map();
  (pages || []).forEach((page, index) => {
    const paragraphs = page?.paragraphs || [];
    // A contents page lists many headings in a row, so nothing starts on it.
    if (paragraphs.filter((p) => headingLabel(p.text)).length >= 3) return;
    const label = headingLabel(paragraphs[0]?.text);
    if (!label) return;
    const entry = { index, pageNumber: page.pageNumber || index + 1, label, at: 0 };
    const key = label.toLowerCase().replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
    const prev = found.get(key);
    if (!prev || better(entry, prev)) found.set(key, entry);
  });
  return [...found.values()]
    .sort((a, b) => a.index - b.index)
    .map(({ index, pageNumber, label }) => ({ index, pageNumber, label }));
}