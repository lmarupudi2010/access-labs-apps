// Adult novels stay off the children's site. A Fiction novel written for older
// readers must not be opened by a child, so opening one by its own address asks
// a grown-up first, and the answer is remembered for the rest of the browser
// session. A children's book that happens to be filed under Fiction — Author
// Tales for ages 6 to 8, for example — is not an adult title and stays open.
//
// Records are never deleted. A buyer who already owns a novel keeps the direct
// address and the reader.

import { recordAgeRange } from "./ageBands.js";
import { BOOK_TYPE, bookTypeOf } from "./bookType.js";

export const FICTION_CATEGORY = "Fiction";
export const MIN_FICTION_AGE = 13;

const UNLOCK_KEY = "alabs-fiction-unlocked";

function categoryOf(book) {
  return String((book && book.category) || "").trim();
}

// The Telugu adult health book, and the English-titled record of the same book.
// They stay published and readable in the adult section. They are not deleted.
export const ADULT_HEALTH_SLUGS = [
  "complete-guide-for-health-and-fitness",
  "complete-health-and-fitness-guide-telugu",
];

export function isAdultHealthBook(book) {
  if (!book) return false;
  const slug = String(book.slug || "").trim().toLowerCase();
  if (ADULT_HEALTH_SLUGS.includes(slug)) return true;
  const title = String(book.title || "").trim().toLowerCase();
  return title === "complete health and fitness guide";
}

// True for an adult title that must stay off the children's shelves, search,
// home page and sitemap:
// - bookType Novel
// - Fiction whose recorded age starts at 13 or above
// - Fiction with no age on the record (the novels that were never given one)
// - the adult health book, which lives in the adult section instead
export function isRestrictedBook(book) {
  if (!book) return false;
  if (isAdultHealthBook(book)) return true;
  if (bookTypeOf(book) === BOOK_TYPE.NOVEL) return true;
  const category = categoryOf(book);
  if (category !== FICTION_CATEGORY && category.toLowerCase() !== "novel") return false;
  const range = recordAgeRange(book);
  if (!range) return true;
  return range[0] >= MIN_FICTION_AGE;
}

// Titles an adult can open in the adult section: the novels, the health book,
// and any other published book whose own age starts at 13.
export function isAdultSectionBook(book) {
  if (!book) return false;
  if (isRestrictedBook(book)) return true;
  const range = recordAgeRange(book);
  return !!range && range[0] >= MIN_FICTION_AGE;
}

// The library sections that hold the novels, gated as a whole on top of the
// per-book check.
export const RESTRICTED_SECTIONS = ["ages-13-plus"];

// A list with the adult novels taken out, for every shelf a child can browse.
export function withoutRestrictedBooks(books) {
  return (books || []).filter((book) => !isRestrictedBook(book));
}

// Whether a grown-up has already passed the check in this session.
export function readFictionUnlock() {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

// Remember the grown-up's answer until the browser session ends, so the check is
// asked once rather than on every title.
export function saveFictionUnlock() {
  try {
    sessionStorage.setItem(UNLOCK_KEY, "1");
  } catch {
    // Private mode with storage blocked: the gate simply asks again next time.
  }
}
