// What kind of book a Book record is, read from its own `bookType` field.
//
// bookType decides the page layout, whether a book counts as a story, whether
// it prints, and which shelf it sits on. Novels are bookType Novel. The
// published Fiction books are stored that way (see
// base44/data/fiction-novels.json). Category stays Fiction. Picture books and
// chapter books stay Storybook and are told apart by category.
//
//   Storybook          a picture book or chapter book: reader, narration, questions
//   Novel              a fiction novel, separate from picture books and chapter books
//   Bundle/Collection  the story layout, paperback only
//   Coloring Book      a printable book: Download PDF, Print, no reader
//   Activity/Workbook  a printable book that also has a paperback edition
//   Non-Fiction        the factual shelf
export const BOOK_TYPE = {
  STORYBOOK: "Storybook",
  NOVEL: "Novel",
  COLORING: "Coloring Book",
  ACTIVITY: "Activity/Workbook",
  BUNDLE: "Bundle/Collection",
  NON_FICTION: "Non-Fiction",
};

// The order the type filter lists them in.
export const BOOK_TYPE_ORDER = [
  BOOK_TYPE.STORYBOOK,
  BOOK_TYPE.NOVEL,
  BOOK_TYPE.BUNDLE,
  BOOK_TYPE.NON_FICTION,
  BOOK_TYPE.COLORING,
  BOOK_TYPE.ACTIVITY,
];

// The labels a visitor reads for each type. Novel is the Fiction menu: the
// books filed as Fiction, not the children's story shelf.
export const BOOK_TYPE_LABELS = {
  [BOOK_TYPE.STORYBOOK]: "Storybooks",
  [BOOK_TYPE.BUNDLE]: "Story collections",
  [BOOK_TYPE.NOVEL]: "Fiction",
  [BOOK_TYPE.NON_FICTION]: "Non-Fiction",
  [BOOK_TYPE.COLORING]: "Coloring books",
  [BOOK_TYPE.ACTIVITY]: "Activity books",
};

// The two printable types: books of pages to colour in or work through, with no
// story to read and nothing to narrate.
export const PRINTABLE_TYPES = [BOOK_TYPE.COLORING, BOOK_TYPE.ACTIVITY];

// Stories the Fiction shelf counts: picture books, chapter books, novels and
// collections. A novel is still a story, so it stays in that total, and it is
// never counted as a picture book.
export const STORY_TYPES = [BOOK_TYPE.STORYBOOK, BOOK_TYPE.NOVEL, BOOK_TYPE.BUNDLE];

const KEY = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z]/g, "");

const BY_KEY = {
  storybook: BOOK_TYPE.STORYBOOK,
  novel: BOOK_TYPE.NOVEL,
  coloringbook: BOOK_TYPE.COLORING,
  activityworkbook: BOOK_TYPE.ACTIVITY,
  bundlecollection: BOOK_TYPE.BUNDLE,
  nonfiction: BOOK_TYPE.NON_FICTION,
};

// A book's type, normalised to one of the stored values ("" when the record
// carries none). Novel is recognised and is not a children's story.
export function bookTypeOf(book) {
  return BY_KEY[KEY(book?.bookType)] || "";
}

export function isStoryType(book) {
  return STORY_TYPES.includes(bookTypeOf(book));
}

// A novel is not a picture book. Published Fiction books store bookType Novel.
// Category Fiction still counts, so a record that has not been updated yet
// stays on the novel shelf.
export function isNovel(book) {
  if (bookTypeOf(book) === BOOK_TYPE.NOVEL) return true;
  return String(book?.category || "").trim().toLowerCase() === "fiction";
}

// Picture books and chapter books are filing labels on category. Novels answer
// "Fiction" or bookType "Novel", and they are left out of the Storybook choice
// so the two shelves cannot list the same title.
const FILING_CATEGORIES = ["Picture Book", "Chapter Book", "Anthology", "Guide", "Book Collection"];

export function bookMatchesCategory(book, value) {
  const wanted = String(value || "").trim();
  if (!wanted) return false;
  // The old Fiction address now opens the children's stories. Adult novels stay
  // off that shelf; a direct Novel filter still matches a novel record.
  if (wanted === "Fiction") return isStorybookType(book);
  if (wanted === BOOK_TYPE.NOVEL) return isNovel(book);
  if (wanted === BOOK_TYPE.STORYBOOK) return isStorybookType(book) && !isNovel(book);
  if (FILING_CATEGORIES.includes(wanted)) return String(book?.category || "").trim() === wanted;
  return bookTypeOf(book) === wanted;
}

export function isStorybookType(book) {
  return bookTypeOf(book) === BOOK_TYPE.STORYBOOK;
}

export function isBundleType(book) {
  return bookTypeOf(book) === BOOK_TYPE.BUNDLE;
}

export function isPrintableType(book) {
  return PRINTABLE_TYPES.includes(bookTypeOf(book));
}

export function isColoringType(book) {
  return bookTypeOf(book) === BOOK_TYPE.COLORING;
}

export function isActivityType(book) {
  return bookTypeOf(book) === BOOK_TYPE.ACTIVITY;
}

export function isNonFictionType(book) {
  return bookTypeOf(book) === BOOK_TYPE.NON_FICTION;
}

export function bookTypeLabel(book) {
  return BOOK_TYPE_LABELS[bookTypeOf(book)] || "";
}