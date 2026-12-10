import { columnForPrintable, isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";

// The Print menu, in the order the tabs appear. Each tab is its own page.
// Activity packs and story printables keep the items they already list.
// Free Printables is the first three cards on the old Free Unpaid Printables
// shelf (newest first, 10 December 2026). Every other shelf card is paid.
export const PRINT_TABS = [
  { id: "activity-packs", label: "Activity Packs", to: "/activity-packs" },
  { id: "story-printables", label: "Story Printables", to: "/storybook-printables" },
  { id: "free-printables", label: "Free Printables", to: "/free-printables" },
  { id: "paid-printables", label: "Paid Printables", to: "/paid-printables" },
];

export const FREE_PRINTABLE_SLUGS = [
  "draw-every-animal-complete-5-book-collection-book-5-parents-and-teachers-guide",
  "draw-every-animal-complete-5-book-collection-book-4-parents-and-teachers-guide",
  "draw-every-animal-complete-5-book-collection-book-3-parents-and-teachers-guide",
];

const FREE_SLUGS = new Set(FREE_PRINTABLE_SLUGS);

export function printTabById(id) {
  return PRINT_TABS.find((tab) => tab.id === id) || null;
}

export function isActivityPackPrintable(item) {
  return String(item?.category || "").trim().toLowerCase() === "activity packs";
}

// Story files already taken off the free shelf, including a complete-book PDF
// whose category was left as an activity sheet.
export function isStoryPrintable(item) {
  return isCompleteBookOrStoryFile(item);
}

export function isFreePrintableItem(item) {
  if (!item || isActivityPackPrintable(item) || isStoryPrintable(item)) return false;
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
