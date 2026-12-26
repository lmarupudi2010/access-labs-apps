import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import { isArchivedDuplicate } from "@/lib/archivedDuplicates";
import { isRestrictedBook } from "@/lib/restrictedBooks";
import { isTeluguAdultHealthBook } from "@/lib/adultHealthGuide";
import { isStorybookType } from "@/lib/bookType";
import { HERO_COVER_SET, selectHeroCovers } from "@/lib/heroCovers";

// The hero is only for individual read-along stories. Coloring books and
// activity workbooks are printable sheets with no story to read, and a
// Bundle/Collection is a volume set rather than one story, so none of them
// becomes a slide even if one is featured again. The book's own bookType
// decides this.
// Request size only. The hero keeps reading until it has the 500-cover cycle
// set, or the catalogue ends. 500 is the set to cycle, not a daily cap.
const HERO_PAGE = 500;
// Only what a slide draws, so paging the whole shelf stays a small read.
const HERO_FIELDS = [
  "id",
  "slug",
  "title",
  "author",
  "ageRange",
  "age_min",
  "age_max",
  "category",
  "bookType",
  "coverImageUrl",
  "created_date",
  "updated_date",
];

const isHeroStory = (book) => isStorybookType(book);

const hasCover = (book) =>
  typeof (book && book.coverImageUrl) === "string" && book.coverImageUrl.trim() !== "";

// One pass over a query, keeping the books a slide can be drawn from: published,
// not an archived copy, a story rather than a printable or a collection, and
// with artwork of its own. Newest created titles come first, so the latest
// books lead the hero as soon as they are published.
async function readStoryCovers(query, setSize = Infinity) {
  const books = [];
  let cursor;
  const seen = new Set();
  for (;;) {
    const result = await base44.entities.Book.filter(query, {
      sort: "-created_date",
      limit: HERO_PAGE,
      fields: HERO_FIELDS,
      ...(cursor ? { cursor } : {}),
    });
    const items = Array.isArray(result) ? result : result?.items || [];
    items.forEach((book) => {
      if (isArchivedDuplicate(book)) return;
      // The home page is the children's front door: a fiction novel never slides here.
      if (isRestrictedBook(book) || isTeluguAdultHealthBook(book)) return;
      if (hasCover(book) && isHeroStory(book)) books.push(book);
    });
    if (books.length >= setSize) break;
    if (Array.isArray(result) || !result?.has_more || !result?.next_cursor) break;
    if (seen.has(result.next_cursor)) break;
    seen.add(result.next_cursor);
    cursor = result.next_cursor;
  }
  return books;
}

// The 500 newest published story covers, cycled one after another. Featured IDs
// are kept only so the gallery below the hero can leave those titles out.
async function loadHeroBooks() {
  const [featured, published] = await Promise.all([
    readStoryCovers({ isPublished: true, featured: true }),
    readStoryCovers({ isPublished: true }, HERO_COVER_SET),
  ]);
  return { featured, books: selectHeroCovers(published, HERO_COVER_SET) };
}

// The cover the hero shows for a book: the artwork the scheduled Drive refresh
// copied into SiteSetting.heroBookImages when there is one, otherwise the cover
// on the book's own record. So a corrected cover reaches the hero on the next
// page view without the catalogue record having to be edited by hand.
function withHeroCovers(books, heroImages) {
  const byBook = new Map(
    (Array.isArray(heroImages) ? heroImages : []).map((item) => [item.bookId, item.imageUrl])
  );
  return books.map((book) => ({ ...book, heroImageUrl: byBook.get(book.id) || "" }));
}

// Only what the home page still shows: the admin's own copy, the story-book
// covers the hero scrolls, and the numbers the hero and the books link quote.
export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    books: [],
    heroBookIds: [],
    freeBook: null,

  });
  const [loading, setLoading] = useState(true);
  const { counts, loading: countsLoading } = useCatalogCounts();

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [setting, freeBooks, hero] = await Promise.all([
        safe(base44.entities.SiteSetting.list().then((settings) => settings[0] || null), null),
        // The free-reading button still opens the catalogue's own free title.
        safe(base44.entities.Book.filter({ isFree: true, isPublished: true }, "sortOrder", 10), []),
        // The hero's own query — see loadHeroBooks above.
        safe(loadHeroBooks(), { featured: [], books: [] }),
      ]);
      if (cancelled) return;
      const freeList = Array.isArray(freeBooks) ? freeBooks : [];
      const freeBook =
        freeList.find((b) => b.readAlongEnabled !== false) || freeList[0] || null;
      setState({
        setting,
        books: withHeroCovers(hero.books, setting?.heroBookImages),
        // Only the featured titles are kept out of the gallery below the hero;
        // the rest of the strip is simply more of the same shelf.
        heroBookIds: hero.featured.map((book) => book.id),
        freeBook,

      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { ...state, counts, rating: counts?.rating, loading: loading || countsLoading };
}
