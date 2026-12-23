// The free try-it files on the Free Samples shelf, mirrored from
// src/lib/printTabs.js (isFreePrintableItem): the five parents-and-teachers
// guides, the three single-page colouring samples and the ten Amazing Me
// printable books. A visitor with no account may open and print the first page
// or two of one of these; the whole file still needs a purchase, a plan or an
// admin, exactly as every other printable.
// Plain JS so the Deno functions and node:test load the same rules.
export const FREE_SAMPLE_GUIDE_SLUGS = [
  "the-dog-who-went-abroad-parents-guide",
  "the-little-mouse-who-wanted-the-strongest-friend-parents-guide",
  "the-sparrows-and-the-mighty-elephant-parents-guide",
  "the-sparrow-and-the-monkey-parents-guide",
  "the-rabbit-who-spoke-for-the-moon-parents-guide",
];

export const FREE_SAMPLE_COLORING_SLUGS = [
  "amazing-me-coloring-page-brave-little-me",
  "i-am-brave-colouring-page",
  "chotus-christmas-colouring",
];

const FREE_SAMPLE_SLUGS = new Set([...FREE_SAMPLE_GUIDE_SLUGS, ...FREE_SAMPLE_COLORING_SLUGS]);

// True for a sheet the site itself offers as a free sample.
export function isFreeSamplePrintable(record) {
  if (!record) return false;
  const slug = String(record.slug || "").trim().toLowerCase();
  if (FREE_SAMPLE_SLUGS.has(slug)) return true;
  if (/^amazing-me-free-printables-v\d+$/i.test(slug)) return true;
  return /amazing me printable book/i.test(String(record.title || ""));
}