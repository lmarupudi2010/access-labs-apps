// Nine published Book records are exact copies of another book: their slug ends
// in "-archived-duplicate" and their description starts "ARCHIVED DUPLICATE".
// They stay published in the database, but no list shows them — the canonical
// record (the one whose slug does not carry the suffix) is the only one listed.
// The match is made on the slug suffix, never on the title, so a real book whose
// title happens to repeat another is untouched.
export const ARCHIVED_DUPLICATE_SUFFIX = "-archived-duplicate";

export function isArchivedDuplicate(book) {
  return String((book && book.slug) || "")
    .trim()
    .toLowerCase()
    .endsWith(ARCHIVED_DUPLICATE_SUFFIX);
}

// The canonical slug behind an archived copy's address, so a link to the copy
// can be sent to the book it duplicates instead of a 404.
export function canonicalSlug(slug) {
  const value = String(slug || "").trim();
  return value.toLowerCase().endsWith(ARCHIVED_DUPLICATE_SUFFIX)
    ? value.slice(0, -ARCHIVED_DUPLICATE_SUFFIX.length)
    : value;
}

// Drop the archived copies from a list of books.
export function withoutArchivedDuplicates(books) {
  return (Array.isArray(books) ? books : []).filter((book) => !isArchivedDuplicate(book));
}