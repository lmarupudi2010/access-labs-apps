// Whether a published story can be sold as a read-along. A book that does not
// open in the reader is never offered for sale.

export function hasReadAlong(book) {
  return book?.hasReadForMe === true || String(book?.readAlongUrl || "").trim() !== "";
}

export function readAlongOpens(book) {
  if (!book) return false;
  if (book.isPublished === false) return false;
  if (book.coming_soon === true) return false;
  if (book.readAlongEnabled === false) return false;
  if (hasReadAlong(book)) return true;
  return Number(book.pageCount) > 0;
}

export function bookIsSellable(book) {
  if (!readAlongOpens(book)) return false;
  if (book.isFree === true) return false;
  return true;
}
