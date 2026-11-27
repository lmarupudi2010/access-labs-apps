// The site's adult titles. A Fiction novel written for older readers (the novels
// are all marked Ages 16+) must not be opened by a child, so opening one asks a
// grown-up first, and the answer is remembered for the rest of the browser
// session on that device. A children's book that happens to be filed under
// Fiction — Author Tales for ages 6 to 8, for example — is not an adult title and
// stays open to everyone.

import { recordAgeRange } from "@/lib/ageBands";

export const FICTION_CATEGORY = "Fiction";
export const MIN_FICTION_AGE = 13;

const UNLOCK_KEY = "alabs-fiction-unlocked";

// True for an adult title: a Fiction book whose own recorded age range starts at
// 13 or above. The book's own age is what decides, so a children's collection
// filed under Fiction is never locked away.
export function isRestrictedBook(book) {
  if (String((book && book.category) || "") !== FICTION_CATEGORY) return false;
  const range = recordAgeRange(book);
  return !!range && range[0] >= MIN_FICTION_AGE;
}

// The library sections that hold the novels, gated as a whole on top of the
// per-book check.
export const RESTRICTED_SECTIONS = ["ages-13-plus"];

// A list with the novels taken out, for the shelves and category pages a child
// browses. The main library keeps them, so an adult still finds them.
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