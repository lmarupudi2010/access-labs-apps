// What kind of book a Book record is, read from its own `bookType` field.
//
// One field decides every visitor-facing question about a book: which page
// layout it gets, whether it counts as a story, whether it prints, and which
// shelf it sits on. Nothing on the site infers a book's kind from its category
// any more — category stays the book's own filing label.
//
//   Storybook          the story layout: reader, narration, vocabulary, questions
//   Bundle/Collection  the story layout, paperback only
//   Novel              the Fiction shelf: older novels, not a children's story
//   Coloring Book      a printable book: Download PDF, Print, no reader
//   Activity/Workbook  a printable book that also has a paperback edition
//   Non-Fiction        the factual shelf
export const BOOK_TYPE = {
  STORYBOOK: "Storybook",
  COLORING: "Coloring Book",
  ACTIVITY: "Activity/Workbook",
  BUNDLE: "Bundle/Collection",
  NOVEL: "Novel",
  NON_FICTION: "Non-Fiction",
};

// The order the type filter lists them in.
export const BOOK_TYPE_ORDER = [
  BOOK_TYPE.STORYBOOK,
  BOOK_TYPE.BUNDLE,
  BOOK_TYPE.NOVEL,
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

// The two types that are stories, and the only ones the stories count holds.
export const STORY_TYPES = [BOOK_TYPE.STORYBOOK, BOOK_TYPE.BUNDLE];

const KEY = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z]/g, "");

const BY_KEY = {
  storybook: BOOK_TYPE.STORYBOOK,
  coloringbook: BOOK_TYPE.COLORING,
  activityworkbook: BOOK_TYPE.ACTIVITY,
  bundlecollection: BOOK_TYPE.BUNDLE,
  novel: BOOK_TYPE.NOVEL,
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