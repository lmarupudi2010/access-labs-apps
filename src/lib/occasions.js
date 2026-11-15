// The four occasion shelves. A tile is shown only when enough published books
// carry the matching Book.occasions tag to make a shelf worth opening — one or
// two titles is not a shelf, so the rest wait until they are tagged.
export const MIN_OCCASION_BOOKS = 3;

export const OCCASIONS = [
  { key: "birthday", label: "Birthday", blurb: "For the birthday child" },
  { key: "first-day-of-school", label: "First day of school", blurb: "Nerves, new starts" },
  { key: "bedtime", label: "Bedtime", blurb: "Quiet wind-down stories" },
  { key: "new-sibling", label: "New sibling", blurb: "A new baby joins in" },
];

export function occasionPath(key) {
  return `/books?occasion=${encodeURIComponent(key)}`;
}

export function booksForOccasion(books, key) {
  if (!key) return books || [];
  return (books || []).filter((book) => (book.occasions || []).includes(key));
}