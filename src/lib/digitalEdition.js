// The site's own digital edition of a book: always this book's read-along view.
// A digital-read click never goes to a retail or search address, a PDF, the
// choices page or the product page. The reader itself checks access, so a paid
// title shows its own lock or guest-pass gate on the read-along route.
export function digitalEditionPath(book) {
  if (!book?.id) return "";
  return `/read-along/${book.id}`;
}