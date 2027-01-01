// Which pages of a coloring book hold a picture, going by the words on them.
// A picture page carries few words or none.

const PRACTICE = /^\W*try (your|the) colou?rs?\b.{0,20}$/i;

const OPENING = [
  /copyright/i, /all rights reserved/i, /\bisbn\b/i, /written and created/i, /created by/i, /published by/i,
  /belongs to/i, /in this book/i, /coloring tips/i, /how each picture works/i, /get ready to (draw|color)/i,
];

// The title page names the book. Later pages may carry its name as a footer.
const TITLE = /colou?ring book/i;

const CLOSING = [
  /colou?r(ing)? tips/i, /notes? (for|to) parents/i, /parents and teachers/i, /talk time/i, /questions to share/i,
  /more (colou?ring )?books/i, /colou?ring (star|award)/i, /also by/i, /about the (author|publisher)/i,
  /all rights reserved/i, /\bisbn\b/i, /certificate/i, /finished (this|the) book/i,
];

// True when the page has something to color. Opening and closing words count
// only near the two ends, because a book can print its title on every page.
export function holdsPicture(text, pageNumber, pageCount) {
  const words = String(text || "").replace(/\s+/g, " ").trim();
  if (PRACTICE.test(words)) return false;
  if (pageNumber <= 6 && OPENING.some((rule) => rule.test(words))) return false;
  if (pageNumber <= 4 && TITLE.test(words)) return false;
  if (pageNumber > pageCount - 8 && pageNumber > pageCount / 2 && CLOSING.some((rule) => rule.test(words))) return false;
  return true;
}

// The nearest page with a picture from `from` in one direction, or null.
// `readText` gives a page's words. When a whole run of pages is turned down the
// rules do not suit this book, so the very next page is used instead.
export async function nearestPicture({ pages, from, step, pageCount, readText, include = false }) {
  const list = step > 0
    ? pages.filter((n) => (include ? n >= from : n > from)).sort((a, b) => a - b)
    : pages.filter((n) => (include ? n <= from : n < from)).sort((a, b) => b - a);
  const tries = list.slice(0, 12);
  for (const n of tries) {
    if (holdsPicture(await readText(n), n, pageCount)) return n;
  }
  return tries.length === 12 ? list[0] : null;
}
