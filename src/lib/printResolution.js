// How wide a coloring book's pages are painted for paper.
//
// The default is about 144 dpi across a US Letter page: crisp outlines and
// modest memory, because a whole book is drawn page by page into one print
// sheet. A book whose line art is finer than that (dense city streets, thin
// windows and railings) prints larger: 3000 px is about 350 dpi on a US Letter
// page, so a full page of hairline detail stays sharp.
//
// This is the print path only. The pictures on screen and in the page chooser
// keep their own smaller size, so a phone still opens the book quickly.
export const DEFAULT_PRINT_WIDTH = 1224;

// Keyed by the book's slug, so no record needs an extra field and one title can
// be raised without touching any other book.
const PRINT_WIDTH_BY_SLUG = {
  "build-a-city-coloring-book": 3000,
};

// The width to paint this book's pages at. Anything unlisted, or listed lower
// than the default, prints at the default.
export function printWidthFor(book) {
  const slug = String(book?.slug || "")
    .trim()
    .toLowerCase();
  const width = Number(PRINT_WIDTH_BY_SLUG[slug]);
  return Number.isFinite(width) && width > DEFAULT_PRINT_WIDTH ? Math.round(width) : DEFAULT_PRINT_WIDTH;
}