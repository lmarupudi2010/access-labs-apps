// The library's category pages: one clean, indexable address per way of
// browsing the catalogue (/collections/fiction, /collections/ages-3-5 …). Each
// page renders the same live grid the library does, narrowed to its own slice,
// with its own title and description so it can be found on its own. The sitemap
// function lists the ones the catalogue really fills; keep the two lists in step
// when a collection is added here.
import { AGE_BANDS, ageRangeOf, bookInGenre, sortBooks } from "@/lib/bookFilters";
import { isBundleType, isPrintableType } from "@/lib/bookType";

function inBand(book, id) {
  const range = ageRangeOf(book);
  const edges = AGE_BANDS.find((band) => band.id === id);
  if (!range || !edges) return false;
  return range[0] <= edges.max && range[1] >= edges.min;
}

const inCategory = (category) => (book) => String(book?.category || "") === category;

export const BOOK_COLLECTIONS = [
  {
    slug: "fiction",
    label: "Stories",
    title: "Stories for children",
    description:
      "Every children's story in the library: picture books, chapter books and story collections, most with read-along narration.",
    match: (book) => bookInGenre(book, "fiction"),
  },
  {
    slug: "non-fiction",
    label: "Non-fiction",
    title: "Non-fiction books for children",
    description:
      "Factual books for young readers, from health and fitness to thinking skills, with narration and word highlighting.",
    match: (book) => bookInGenre(book, "non-fiction"),
  },
  {
    slug: "ages-3-5",
    label: "Ages 3–5",
    title: "Books for ages 3–5",
    description:
      "Picture books and first stories for ages 3 to 5, with read-along narration a grown-up and a child can share.",
    match: (book) => inBand(book, "3-5"),
  },
  {
    slug: "ages-6-8",
    label: "Ages 6–8",
    title: "Books for ages 6–8",
    description:
      "Early chapter books and longer picture books for ages 6 to 8, with narration and word highlighting.",
    match: (book) => inBand(book, "6-8"),
  },
  {
    slug: "ages-9-12",
    label: "Ages 9–12",
    title: "Books for ages 9–12",
    description:
      "Chapter books and collections for readers aged 9 to 12, with narration for the titles that carry it.",
    match: (book) => inBand(book, "9-12"),
  },
  {
    slug: "ages-13-plus",
    label: "Ages 13+",
    title: "Books for ages 13 and up",
    description:
      "Titles written for teenagers and older readers, with the age range recorded on every book.",
    match: (book) => inBand(book, "13+"),
  },
  {
    slug: "picture-books",
    label: "Picture books",
    title: "Picture books for children",
    description:
      "Picture books with an illustration on every spread, most with a Read for Me narration for ages 3 to 8.",
    match: inCategory("Picture Book"),
  },
  {
    slug: "chapter-books",
    label: "Chapter books",
    title: "Chapter books for young readers",
    description:
      "Chapter books for readers moving on from picture books, with read-along narration and word highlighting.",
    match: inCategory("Chapter Book"),
  },
  {
    slug: "coloring-books",
    label: "Coloring books",
    title: "Coloring books and activity workbooks to print at home",
    description:
      "Coloring books and activity workbooks you can print at home, page by page, for children aged 3 and up.",
    // One shelf for both printable types; each can still be filtered on its own
    // in the library.
    match: (book) => isPrintableType(book),
  },
  {
    slug: "story-collections",
    label: "Story collections",
    title: "Story collections and bundles",
    description:
      "Several complete stories gathered into one book, so a shelf of favourites travels together.",
    match: (book) => isBundleType(book),
  },
  {
    slug: "anthologies",
    label: "Anthologies",
    title: "Children's story anthologies",
    description: "Short stories gathered into a single volume, for reading a little at a time.",
    match: inCategory("Anthology"),
  },
];

export function collectionBySlug(slug) {
  const wanted = String(slug || "").toLowerCase();
  return BOOK_COLLECTIONS.find((collection) => collection.slug === wanted) || null;
}

// The books on one category page, newest first. The library index has already
// set the archived duplicate copies aside, so they never reach a shelf.
export function booksInCollection(books, collection) {
  if (!collection) return [];
  return sortBooks((books || []).filter((book) => collection.match(book)), "newest");
}