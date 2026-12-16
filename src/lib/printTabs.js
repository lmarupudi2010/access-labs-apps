import { columnForPrintable, isCompleteBookOrStoryFile } from "./freePrintableColumns.js";

// The Print menu, in the order the tabs appear. Each tab is its own page.
// Activity packs and story printables keep the items they already list.
// Free Printables is the next five shelf cards after every Draw Every Animal
// guide (newest first, 10 December 2026). Each of those PDFs is 2 pages.
// Draw Every Animal, and every other shelf card, is paid.
export const PRINT_TABS = [
  { id: "activity-packs", label: "Activity Packs", to: "/activity-packs" },
  { id: "story-printables", label: "Story Printables", to: "/storybook-printables" },
  { id: "free-printables", label: "Free Samples", to: "/free-printables" },
  { id: "paid-printables", label: "Paid Printables", to: "/paid-printables" },
];

export const FREE_PRINTABLE_SLUGS = [
  "the-dog-who-went-abroad-parents-guide",
  "the-little-mouse-who-wanted-the-strongest-friend-parents-guide",
  "the-sparrows-and-the-mighty-elephant-parents-guide",
  "the-sparrow-and-the-monkey-parents-guide",
  "the-rabbit-who-spoke-for-the-moon-parents-guide",
];

// Single-page coloring samples. They were filed on the paid Colouring chip even
// though each is a free try-it page (≤3 pages / one sheet).
export const FREE_COLORING_PAGE_SLUGS = [
  "amazing-me-coloring-page-brave-little-me",
  "i-am-brave-colouring-page",
  "chotus-christmas-colouring",
];

const FREE_SLUGS = new Set(FREE_PRINTABLE_SLUGS);
const FREE_COLORING_SLUGS = new Set(FREE_COLORING_PAGE_SLUGS);

export function printTabById(id) {
  return PRINT_TABS.find((tab) => tab.id === id) || null;
}

// Amazing Me volumes 1–10 are free printable sample packs. They used to sit on
// the Activity Packs tab because their category string says Activity Packs.
export function isAmazingMeFreePrintable(item) {
  const slug = String(item?.slug || "").trim().toLowerCase();
  if (/^amazing-me-free-printables-v\d+$/i.test(slug)) return true;
  return /amazing me printable book/i.test(String(item?.title || ""));
}

export function isFreeColoringPage(item) {
  return FREE_COLORING_SLUGS.has(String(item?.slug || "").trim());
}

export function isActivityPackPrintable(item) {
  if (isAmazingMeFreePrintable(item)) return false;
  return String(item?.category || "").trim().toLowerCase() === "activity packs";
}

export function isDrawEveryAnimal(item) {
  return /draw every animal/i.test(String(item?.title || ""));
}

// Story files already taken off the free shelf, including a complete-book PDF
// whose category was left as an activity sheet.
export function isStoryPrintable(item) {
  return isCompleteBookOrStoryFile(item);
}

export function isFreePrintableItem(item) {
  if (!item || isStoryPrintable(item) || isDrawEveryAnimal(item)) return false;
  if (isAmazingMeFreePrintable(item) || isFreeColoringPage(item)) return true;
  if (isActivityPackPrintable(item)) return false;
  return FREE_SLUGS.has(String(item.slug || ""));
}

export function isPaidPrintableItem(item) {
  if (!item || isActivityPackPrintable(item) || isStoryPrintable(item) || isFreePrintableItem(item)) {
    return false;
  }
  return !!columnForPrintable(item);
}

// The one tab a printable belongs on, or null when it is not one of these products.
export function tabForPrintable(item) {
  if (isActivityPackPrintable(item)) return printTabById("activity-packs");
  if (isStoryPrintable(item)) return printTabById("story-printables");
  if (isFreePrintableItem(item)) return printTabById("free-printables");
  if (isPaidPrintableItem(item)) return printTabById("paid-printables");
  return null;
}
