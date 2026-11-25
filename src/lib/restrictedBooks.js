// The site's adult titles. Fiction novels are written for older readers (every
// one of them is marked Ages 16+), so children under 13 must neither see them in
// a listing nor open one. Every surface that lists or opens a book asks this
// module instead of testing the category itself, so the rule lives in one place.

export const FICTION_CATEGORY = "Fiction";
export const MIN_FICTION_AGE = 13;

// True for a Fiction novel: the one category held back from younger readers.
export function isRestrictedBook(book) {
  return String((book && book.category) || "") === FICTION_CATEGORY;
}

// A list with the restricted titles taken out, for any listing that must not
// show them.
export function withoutRestrictedBooks(books) {
  return (books || []).filter((book) => !isRestrictedBook(book));
}