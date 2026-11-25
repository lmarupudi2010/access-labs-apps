// The site's adult titles. Fiction novels are written for older readers (every
// one of them is marked Ages 16+), so a child under 13 must not open one. The
// titles still appear in the library; opening one asks a grown-up first, and the
// answer is remembered for the rest of the browser session on that device.

export const FICTION_CATEGORY = "Fiction";
export const MIN_FICTION_AGE = 13;

const UNLOCK_KEY = "alabs-fiction-unlocked";

// True for a Fiction novel: the one category held behind the grown-up check.
export function isRestrictedBook(book) {
  return String((book && book.category) || "") === FICTION_CATEGORY;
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