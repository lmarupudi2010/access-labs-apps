// A slug can sit on more than one Book row: a published live card and an
// unpublished or archived copy. The public page must open the published row.
// Limit-1 lookups that ignore publication return the unpublished copy first
// for Glass Beneath the Tide and the three Blackwood collections.

export function asBookRows(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

export function pickPublishedBook(rows) {
  const books = asBookRows(rows).filter(Boolean);
  return books.find((book) => book.isPublished === true) || null;
}
