import { columnForPrintable, isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";

// The Print menu, in the order the tabs appear. Each tab is its own page.
// Activity packs and story printables keep the items they already list.
// Free Printables is the next five shelf cards after every Draw Every Animal
// guide (newest first, 10 December 2026). Each of those PDFs is 2 pages.
// Draw Every Animal, and every other shelf card, is paid.
export const PRINT_TABS = [
  { id: "activity-packs", label: "Activity Packs", to: "/activity-packs" },
  { id: "story-printables", label: "Story Printables", to: "/storybook-printables" },
  { id: "free-printables", label: "Free Printables", to: "/free-printables" },
  { id: "paid-printables", label: "Paid Printables", to: "/paid-printables" },
];

export const FREE_PRINTABLE_SLUGS = [
  "the-dog-who-went-abroad-parents-guide",
  "the-little-mouse-who-wanted-the-strongest-friend-parents-guide",
  "the-sparrows-and-the-mighty-elephant-parents-guide",
  "the-sparrow-and-the-monkey-parents-guide",
  "the-rabbit-who-spoke-for-the-moon-parents-guide",
  // The email-gated free printables. Each one names the paid book it leads to.
  "draw-animals-three-steps",
  "i-am-brave-colouring-page",
  "maple-street-finish-the-scene",
  "goodnight-little-toes-page-one",
  "my-rainbow-of-feelings-chart",
  "h-is-for-hugo-tracing",
  "chotus-christmas-colouring",
  "speed-word-bookmark",
  "classroom-pack-five-pages",
  "sibling-bundle-two-pages",
];

const FREE_SLUGS = new Set(FREE_PRINTABLE_SLUGS);

export function printTabById(id) {
  return PRINT_TABS.find((tab) => tab.id === id) || null;
}

export function isActivityPackPrintable(item) {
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
  if (!item || isActivityPackPrintable(item) || isStoryPrintable(item) || isDrawEveryAnimal(item)) return false;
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