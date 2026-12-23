// The digital edition of a book is its read-along. Every book-page "Digital
// edition" control opens that book's read-along player directly: never a Read
// to Myself file, a PDF, or the ?edition=myself address.
export function digitalEditionPath(book) {
  if (!book?.id) return "";
  return `/read-along/${book.id}?mode=readToMe`;
}
