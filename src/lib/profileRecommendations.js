// Three books for one child reader, chosen from the two things a profile knows:
// its age band and the reading level the parent placed it at. Age decides the
// shelf, level decides the order inside it, and a book the child has already
// finished is never offered again.

import { parseAgeRange } from "@/lib/ageMatch";
import { clampLevel, levelOf } from "@/lib/readingLevels";

// How many years a book sits away from the child's band. 0 means the two ranges
// overlap, so anything at 0 is a fit. A book with no age recorded sits behind
// every book that has one.
function ageGap(book, band) {
  const bookRange = parseAgeRange(book?.ageRange);
  const childRange = parseAgeRange(band);
  if (!bookRange || !childRange) return 8;
  if (bookRange[0] <= childRange[1] && childRange[0] <= bookRange[1]) return 0;
  return bookRange[0] > childRange[1]
    ? bookRange[0] - childRange[1]
    : childRange[0] - bookRange[1];
}

// How far a book sits from the child's placed level, in levels. Without a
// placed level nothing is measured, so age alone decides.
function levelGap(book, level) {
  if (!level) return 0;
  const bookLevel = levelOf(book);
  return bookLevel ? Math.abs(bookLevel - level) : 6;
}

// The three books, best fit first. Books inside the age band always come before
// books outside it, so a thin shelf still fills with the nearest titles rather
// than an empty card.
export function suggestForProfile(books = [], profile, finishedIds = new Set(), limit = 3) {
  const level = clampLevel(profile?.reading_level);
  const rows = books
    .filter((book) => book && book.id && !finishedIds.has(book.id))
    .map((book) => ({
      book,
      gap: ageGap(book, profile?.ageBand),
      levels: levelGap(book, level),
    }));

  const inside = rows.filter((row) => row.gap === 0);
  const outside = rows.filter((row) => row.gap > 0);
  const order = (a, b) =>
    a.gap - b.gap ||
    a.levels - b.levels ||
    String(a.book.title || "").localeCompare(String(b.book.title || ""));

  return [...inside.sort(order), ...outside.sort(order)].slice(0, limit).map((row) => row.book);
}