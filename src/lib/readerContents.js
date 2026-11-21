// Chapter openings for a long book's contents drawer.
//
// An extracted PDF page carries no structure, so a heading is recognised by a
// short line that opens one: "Chapter 12: ...", "PART THREE: ...",
// "Appendix B: ...", or front/back matter such as "Introduction". Two things are
// deliberately not chapter starts: a contents page, which lists many headings in
// a row, and a chapter's own summary page ("Chapter 4 Takeaways").
const MAX_HEADING_LENGTH = 120;

const PART = /^part\s+([A-Za-z]+|\d+)\b/i;
const CHAPTER = /^chapter\s+(\d+)\b/i;
const TELUGU_CHAPTER = /^అధ్యాయం\s*(\d+)/;
const APPENDIX = /^appendix\s+[A-Z0-9]+\b/i;
const FRONT_MATTER = /^(introduction|foreword|preface|prologue|epilogue|conclusion|afterword|appendix)\b/i;
const TELUGU_FRONT_MATTER = /^(పరిచయం|ముందుమాట|ముగింపు|ఉపసంహారం)/;
const SUMMARY_END = /takeaways?\s*$/i;
const SMALL_WORDS = new Set(["and", "or", "of", "the", "to", "for", "in", "a", "an", "at", "on", "with"]);

// "PART FIVE: OPTIMIZATION AND LONGEVITY" reads badly in a contents list.
function titleish(text) {
  return String(text).toLowerCase().replace(/[a-z0-9][a-z0-9'’\-]*/gi, (word, offset) =>
    offset > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)
  );
}

function isHeadingLine(text) {
  const line = String(text || "").trim();
  if (!line || line.length > MAX_HEADING_LENGTH) return false;
  return (
    PART.test(line) ||
    CHAPTER.test(line) ||
    TELUGU_CHAPTER.test(line) ||
    APPENDIX.test(line) ||
    FRONT_MATTER.test(line) ||
    TELUGU_FRONT_MATTER.test(line)
  );
}

function headingLabel(paragraphs, i) {
  const text = String(paragraphs[i]?.text || "").trim();
  if (!isHeadingLine(text)) return null;
  // A heading that introduces a table ("Appendix | Contents | Page Count") is a
  // directory entry, not the start of a chapter.
  if (String(paragraphs[i + 1]?.text || "").includes(" | ")) return null;
  if (SUMMARY_END.test(text)) return null;
  if (PART.test(text)) return titleish(text);
  if (CHAPTER.test(text) || APPENDIX.test(text) || TELUGU_CHAPTER.test(text)) return text;
  const telugu = text.match(TELUGU_FRONT_MATTER);
  if (telugu) return telugu[0];
  const front = text.match(FRONT_MATTER);
  if (front) return front[1].charAt(0).toUpperCase() + front[1].slice(1).toLowerCase();
  return null;
}

// The same heading can appear twice: a part teased at the end of the previous
// chapter, and the page the part really opens on. The plain heading (no
// parenthetical) that sits highest on its page wins.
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
    if (paragraphs.filter((p) => isHeadingLine(p.text)).length >= 3) return;
    paragraphs.forEach((_, i) => {
      const label = headingLabel(paragraphs, i);
      if (!label) return;
      const entry = { index, pageNumber: page.pageNumber || index + 1, label, at: i };
      const key = label.toLowerCase().replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
      const prev = found.get(key);
      if (!prev || better(entry, prev)) found.set(key, entry);
    });
  });
  return [...found.values()]
    .sort((a, b) => a.index - b.index)
    .map(({ index, pageNumber, label }) => ({ index, pageNumber, label }));
}