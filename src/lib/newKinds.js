import { isActivityType, isBundleType, isColoringType, isStoryType } from "./bookType.js";

// The category buttons on the new-items library. Coloring books and activity
// books are separate: a coloring book is never listed as an activity book.
export const NEW_KINDS = [
  { id: "stories", label: "Stories" },
  { id: "activities", label: "Activities" },
  { id: "digital", label: "Digital products" },
  { id: "coloring", label: "Coloring books" },
  { id: "activity-books", label: "Activity books" },
];

const BOOK_KINDS = new Set(["stories", "coloring", "activity-books"]);
const CATALOG_KINDS = new Set(["activities", "digital"]);

export function isBookNewKind(id) {
  return BOOK_KINDS.has(id);
}

export function isCatalogNewKind(id) {
  return CATALOG_KINDS.has(id);
}

// Stories are picture books, chapter books and novels. A coloring book, an
// activity book and a story collection are each a different button.
export function bookInNewKind(book, kind) {
  if (kind === "stories") return isStoryType(book) && !isBundleType(book);
  if (kind === "coloring") return isColoringType(book);
  if (kind === "activity-books") return isActivityType(book);
  return false;
}
