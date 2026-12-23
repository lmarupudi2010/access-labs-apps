// The children's shelf: one shelf of its own for ages 3 to 12.
//
// A title belongs here only when the age already written on its own record sits
// inside that range and stops before the teen years. Nothing is inferred: a book
// with no age on its record stays off the shelf rather than being guessed at, and
// a title marked 13+, 15+, 16+, teen, young adult or adult stays on the site's
// existing Fiction and adult paths.
import { recordAgeRange } from "@/lib/ageBands";

export const CHILDREN_MIN_AGE = 3;
export const CHILDREN_MAX_AGE = 12;
export const CHILDREN_SHELF_PATH = "/childrens-books";
export const CHILDREN_SHELF_LABEL = "Children's shelf, ages 3–12";

// The book's own age range, when it is a children's range; null when the shelf
// must not show it. A range that reaches 13 or older is never a children's book,
// and a range that ends before 3 is a baby book rather than one for this shelf.
export function childrenShelfAge(book) {
  const range = recordAgeRange(book);
  if (!range) return null;
  const [min, max] = range;
  if (max < CHILDREN_MIN_AGE) return null;
  if (max > CHILDREN_MAX_AGE) return null;
  return range;
}

export function isChildrenShelfBook(book) {
  return childrenShelfAge(book) !== null;
}

// The same rule for a list: every book the children's shelf may show, and
// nothing else. Search, filters and cards on the shelf all start from this list.
export function childrenShelfBooks(books) {
  return (Array.isArray(books) ? books : []).filter(isChildrenShelfBook);
}