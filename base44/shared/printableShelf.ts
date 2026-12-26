// What the Free Samples and Paid Printables pages list, counted for the public
// figures. The two pages each read the shelf records themselves; this module
// answers the one question the home strip and the Shop's stat row ask: how many
// cards do those two pages show between them?
//
// The rules below mirror the pages exactly (src/lib/printTabs.js and
// src/lib/freePrintableColumns.js): a published shelf file in one of the
// printables columns, with a file behind it, minus the activity packs (their own
// tab), the complete-book and classroom files (they stay on the book) and the
// four pair-set duplicates the shelf hides. The five free slugs are on the free
// page; every other column card is on the paid page. Both are counted, so the
// figure is the two shelves together.
//
// Which records have a file is not decided here: the caller passes the ids the
// download gate itself reports (availableIds in protectedDownload.ts), so the
// count can never disagree with the files the pages can open.

// The five free samples (src/lib/printTabs.js).
export const FREE_SHELF_SLUGS = [
  "the-dog-who-went-abroad-parents-guide",
  "the-little-mouse-who-wanted-the-strongest-friend-parents-guide",
  "the-sparrows-and-the-mighty-elephant-parents-guide",
  "the-sparrow-and-the-monkey-parents-guide",
  "the-rabbit-who-spoke-for-the-moon-parents-guide",
];

// Pair-set parent guides hidden from the shelf (src/lib/shelfDuplicates.js).
export const HIDDEN_SHELF_DUPLICATE_IDS = [
  "6b17526da2227e641aa415c0",
  "6b17526e5038c7cfa6c09413",
  "6b1752711185d54ae84a02c9",
  "6b175273e73535dd440d93cd",
];

// The stored categories that make up the printables columns.
const COLUMN_CATEGORIES = new Set([
  "activity packs",
  "activity sheets",
  "checklist",
  "checklists",
  "chocolate",
  "chocolates",
  "coloring pages",
  "colouring pages",
  "nutrition guide",
  "nutrition guides",
  "dietitian advice",
  "parent guide",
  "parent guides",
  "planner",
  "planners",
  "worksheet",
  "worksheets",
]);

const STORY_CATEGORIES = new Set(["complete books", "complete book", "storybook", "storybooks"]);

const categoryKey = (value: any) => String(value || "").trim().toLowerCase();

// A story or complete-book file filed on the printables entity: it stays on the
// book and never takes a card on either shelf.
function isStoryFile(row: any) {
  if (STORY_CATEGORIES.has(categoryKey(row?.category))) return true;
  const title = String(row?.title || "");
  return /complete book/i.test(title) || /classroom reader/i.test(title);
}

// Does this record take a card on the free or paid printables shelf?
export function isShelfCard(row: any, ids: Set<string>) {
  if (!row || row.show_on_printables_shelf !== true) return false;
  if (!ids || !ids.has(String(row.id || ""))) return false;
  if (HIDDEN_SHELF_DUPLICATE_IDS.includes(String(row.id || ""))) return false;
  if (isStoryFile(row)) return false;
  if (categoryKey(row.category) === "activity packs") return false;
  return COLUMN_CATEGORIES.has(categoryKey(row.category));
}

export function countShelfCards(rows: any[], ids: Set<string>) {
  return (Array.isArray(rows) ? rows : []).filter((row) => isShelfCard(row, ids)).length;
}

const FREE_COLORING_SLUGS = new Set([
  "amazing-me-coloring-page-brave-little-me",
  "i-am-brave-colouring-page",
  "chotus-christmas-colouring",
]);

// The cards the Free Printables page itself lists (src/lib/printTabs.js).
export function isFreeShelfCard(row: any, ids: Set<string>) {
  if (!isShelfCard(row, ids)) return false;
  const slug = String(row?.slug || "").trim().toLowerCase();
  if (/^amazing-me-free-printables-v\d+$/i.test(slug)) return true;
  if (/amazing me printable book/i.test(String(row?.title || ""))) return true;
  if (FREE_COLORING_SLUGS.has(slug)) return true;
  return FREE_SHELF_SLUGS.includes(slug);
}

export function countFreeShelfCards(rows: any[], ids: Set<string>) {
  return (Array.isArray(rows) ? rows : []).filter((row) => isFreeShelfCard(row, ids)).length;
}