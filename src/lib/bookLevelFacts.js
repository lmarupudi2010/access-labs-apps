// A book's reading level as a parent reads it on the book page and in the
// search filters.
//
// Two reading-level fields live on a Book and are kept apart on purpose:
//   - reading_level, the site-wide 1–12 scale (src/lib/readingLevels.js), which
//     drives the level bands;
//   - readingLevel, the book's own label ("Early Reader"). It is shown and
//     filtered as a label and never turned into a number.
// Labels were typed by hand in several styles, so the standard ones are matched
// whatever their case, spacing or hyphen, and anything else is kept as written.

import { LEVEL_BANDS, clampLevel, matchesLevelBands } from "./readingLevels.js";

export const READING_LEVEL_LABELS = ["Pre-Reader", "Early Reader", "Beginning Reader", "Fluent Reader"];

const LABEL_KEYS = new Map([
  ["prereader", "Pre-Reader"],
  ["prereaders", "Pre-Reader"],
  ["earlyreader", "Early Reader"],
  ["earlyreaders", "Early Reader"],
  ["beginningreader", "Beginning Reader"],
  ["beginnerreader", "Beginning Reader"],
  ["beginningreaders", "Beginning Reader"],
  ["fluentreader", "Fluent Reader"],
  ["fluentreaders", "Fluent Reader"],
]);

const PRINTABLE_TYPES = ["coloring book", "activity/workbook"];

function isPrintable(book) {
  return (
    PRINTABLE_TYPES.includes(String(book?.bookType || "").trim().toLowerCase()) ||
    String(book?.category || "").trim().toLowerCase() === "coloring book"
  );
}

export function normaliseReadingLevelLabel(value) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const key = text.toLowerCase().replace(/[^a-z]/g, "");
  return LABEL_KEYS.get(key) || text;
}

// The book's own label, or "" for a printable (it is coloured, not read) or a
// book with none.
export function readingLevelLabelOf(book) {
  if (!book || isPrintable(book)) return "";
  return normaliseReadingLevelLabel(book.readingLevel);
}

// The search page's reading-level options, taken from the books it found so no
// option leads to an empty list: the 1–12 bands those books fall in, then their
// own labels (standard ones first, in reading order, then any others A–Z).
export function readingLevelOptionsFor(books) {
  const bandCounts = new Map();
  const labelCounts = new Map();
  for (const book of books || []) {
    if (isPrintable(book)) continue;
    const level = clampLevel(book?.reading_level);
    const band = level ? LEVEL_BANDS.find((b) => level >= b.min && level <= b.max) : null;
    if (band) bandCounts.set(band.id, (bandCounts.get(band.id) || 0) + 1);
    const label = readingLevelLabelOf(book);
    if (label) labelCounts.set(label, (labelCounts.get(label) || 0) + 1);
  }
  const bands = LEVEL_BANDS.filter((band) => bandCounts.has(band.id)).map((band) => ({
    id: band.id,
    label: `${band.name} (L${band.min}–${band.max})`,
    count: bandCounts.get(band.id),
  }));
  const rank = (label) => {
    const at = READING_LEVEL_LABELS.indexOf(label);
    return at >= 0 ? at : READING_LEVEL_LABELS.length;
  };
  const labels = Array.from(labelCounts, ([label, count]) => ({ label, count })).sort(
    (a, b) => rank(a.label) - rank(b.label) || a.label.localeCompare(b.label)
  );
  return { bands, labels };
}

// The search page's reading-level filter: with nothing chosen every book
// passes; otherwise a book passes when its 1–12 level falls in a chosen band or
// its own label is a chosen label. A printable never passes.
export function matchesReadingLevel(book, { bands = [], labels = [] } = {}) {
  if (!bands.length && !labels.length) return true;
  if (!book || isPrintable(book)) return false;
  if (bands.length && matchesLevelBands(book.reading_level, bands)) return true;
  const label = readingLevelLabelOf(book);
  return !!label && labels.map(normaliseReadingLevelLabel).includes(label);
}
