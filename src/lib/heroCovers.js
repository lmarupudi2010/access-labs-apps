// Home hero rotation: up to 500 published story covers, newest books first.
// The slideshow turns every four seconds. Fewer than 500 eligible covers means
// the hero uses every cover that is available.

export const HERO_COVER_LIMIT = 500;
export const HERO_ROTATE_MS = 4000;

function createdAt(book) {
  const created = Date.parse(book?.created_date || "");
  if (Number.isFinite(created)) return created;
  const updated = Date.parse(book?.updated_date || "");
  return Number.isFinite(updated) ? updated : 0;
}

// Newest created titles first. A book with no date sorts after dated titles.
export function newestHeroCovers(books) {
  const list = Array.isArray(books) ? books.filter((book) => book && book.id) : [];
  return [...list].sort((a, b) => createdAt(b) - createdAt(a) || String(a.id).localeCompare(String(b.id)));
}

export function selectHeroCovers(books, limit = HERO_COVER_LIMIT) {
  const cap = Number.isFinite(limit) ? Math.max(0, limit) : HERO_COVER_LIMIT;
  return newestHeroCovers(books).slice(0, cap);
}
