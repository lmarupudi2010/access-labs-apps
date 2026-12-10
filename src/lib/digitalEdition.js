// The site's own digital edition of a book. Always the reader, which checks
// access before any file address is returned. Never a raw PDF or a retail link.
export function digitalEditionPath(book) {
  if (!book?.id) return "";
  return `/read-along/${book.id}`;
}
