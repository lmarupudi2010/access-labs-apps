import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import { isArchivedDuplicate } from "@/lib/archivedDuplicates";

// The hero is only for individual read-along stories. Colouring and activity
// books are printable sheets with no story to read, and a Book Collection is a
// volume set rather than one story, so none of them becomes a slide even if one
// is featured again.
const NON_STORY_CATEGORIES = ["coloring book", "activity book", "book collection"];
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
  "coverImageUrl",
  // Needed to tell a corrected cover on the record from an older Drive copy.
  "updated_date",
];

const isHeroStory = (book) => {
  const category = String((book && book.category) || "").trim().toLowerCase();
  return !NON_STORY_CATEGORIES.includes(category);
};

const hasCover = (book) =>
  typeof (book && book.coverImageUrl) === "string" && book.coverImageUrl.trim() !== "";

// One pass over a query, keeping the books a slide can be drawn from: published,
// not an archived copy, a story rather than a printable or a collection, and
// with artwork of its own.
async function readStoryCovers(query) {
  const books = [];
  let cursor;
  for (let page = 0; page < 8; page += 1) {
    const result = await base44.entities.Book.filter(query, {
      sort: "-updated_date",
      limit: HERO_PAGE,
      fields: HERO_FIELDS,
      ...(cursor ? { cursor } : {}),
    });
    (result?.items || []).forEach((book) => {
      if (isArchivedDuplicate(book)) return;
      if (hasCover(book) && isHeroStory(book)) books.push(book);
    });
    if (!result?.has_more || !result?.next_cursor) break;
    cursor = result.next_cursor;
  }
  return books;
}

// Read only the published featured selection at load time. Never fill the
// carousel with unfeatured books, even when the featured selection is empty.
async function loadHeroBooks() {
  return readStoryCovers({ isPublished: true, featured: true });
}

// The cover the hero shows for a book: the artwork the scheduled Drive refresh
// copied into SiteSetting.heroBookImages when there is one, otherwise the cover
// on the book's own record. So a corrected cover reaches the hero on the next
// page view without the catalogue record having to be edited by hand.
function withHeroCovers(books, heroImages) {
  const byBook = new Map(
    (Array.isArray(heroImages) ? heroImages : []).map((item) => [item.bookId, item])
  );
  return books.map((book) => {
    const copy = byBook.get(book.id);
    if (!copy || !copy.imageUrl) return { ...book, heroImageUrl: "" };
    // A cover replaced on the book's own record after that Drive copy was taken
    // is the newer artwork — the one carrying the author the record now credits
    // — so it is drawn instead of the older copy, at once, without waiting for
    // the next scheduled refresh.
    const recordIsNewer =
      book.updated_date && copy.refreshedAt
        ? new Date(book.updated_date).getTime() > new Date(copy.refreshedAt).getTime()
        : false;
    return { ...book, heroImageUrl: recordIsNewer ? "" : copy.imageUrl };
  });
}

// Only what the home page still shows: the admin's own copy, the story-book
// covers the hero scrolls, and the numbers the hero and the books link quote.
export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    books: [],
    freeBook: null,

  });
  const [loading, setLoading] = useState(true);
  const { counts, loading: countsLoading } = useCatalogCounts();

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [setting, freeBooks, heroBooks] = await Promise.all([
        safe(base44.entities.SiteSetting.list().then((settings) => settings[0] || null), null),
        // The free-reading button still opens the catalogue's own free title.
        safe(base44.entities.Book.filter({ isFree: true, isPublished: true }, "sortOrder", 10), []),
        // The hero's own query — see loadHeroBooks above.
        safe(loadHeroBooks(), []),
      ]);
      if (cancelled) return;
      const freeList = Array.isArray(freeBooks) ? freeBooks : [];
      const freeBook =
        freeList.find((b) => b.readAlongEnabled !== false) || freeList[0] || null;
      setState({
        setting,
        books: withHeroCovers(heroBooks, setting?.heroBookImages),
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