// A book counts as new when it was published in the last seven days.
// The New page, the Just added shelf, and New this week all use this window.

export const NEW_BOOK_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function addedWithinLastWeek(book, now = Date.now()) {
  const created = Date.parse(book?.created_date || "");
  return Number.isFinite(created) && now - created <= NEW_BOOK_WINDOW_MS && now >= created;
}

export function booksAddedThisWeek(books, now = Date.now()) {
  return (books || [])
    .filter((book) => addedWithinLastWeek(book, now))
    .sort((a, b) => Date.parse(b.created_date) - Date.parse(a.created_date));
}
