// The four occasion shelves. A tile is only shown when at least one published
// book carries the matching Book.occasions tag, so an empty shelf can never
// appear on the shop.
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