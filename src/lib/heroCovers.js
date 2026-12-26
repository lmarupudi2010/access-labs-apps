// Home hero rotation: a set of 500 published story covers, newest books first.
// The slideshow turns every four seconds and loops through that whole set.
// 500 is the set to cycle. It is not a daily limit, and there is no per-day cap.

export const HERO_COVER_SET = 500;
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

// The rotation set: the newest covers, up to 500. Fewer than 500 eligible
// covers means the hero cycles every cover that is available.
export function selectHeroCovers(books, setSize = HERO_COVER_SET) {
  const size = Number.isFinite(setSize) ? Math.max(0, setSize) : HERO_COVER_SET;
  return newestHeroCovers(books).slice(0, size);
}
