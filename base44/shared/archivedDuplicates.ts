// Server-side mirror of src/lib/archivedDuplicates.js. Nine published Book
// records are exact copies of another book: their slug ends in
// "-archived-duplicate". They stay published, but counts and lists leave them
// out, matched on the slug suffix and never on the title.
export const ARCHIVED_DUPLICATE_SUFFIX = "-archived-duplicate";

export function isArchivedDuplicateSlug(slug: unknown): boolean {
  return String(slug || "")
    .trim()
    .toLowerCase()
    .endsWith(ARCHIVED_DUPLICATE_SUFFIX);
}

export function withoutArchivedDuplicates<T extends { slug?: string | null }>(books: T[]): T[] {
  return (Array.isArray(books) ? books : []).filter((book) => !isArchivedDuplicateSlug(book?.slug));
}