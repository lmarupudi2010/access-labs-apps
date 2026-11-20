import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import { isArchivedDuplicate } from "@/lib/archivedDuplicates";

// Below this many featured stories the hero tops up, so it never runs with no
// slides or a single one.
const HERO_MIN_SLIDES = 3;
// The hero is only for individual read-along stories. Colouring and activity
// books are printable sheets with no story to read, and a Book Collection is a
// volume set rather than one story, so none of them becomes a slide even if one
// is featured again.
const NON_STORY_CATEGORIES = ["coloring book", "activity book", "book collection"];
const HERO_PAGE = 200;

const isHeroStory = (book) => {
  const category = String((book && book.category) || "").trim().toLowerCase();
  return !NON_STORY_CATEGORIES.includes(category);
};

const hasCover = (book) =>
  typeof (book && book.coverImageUrl) === "string" && book.coverImageUrl.trim() !== "";

// The hero's slides, read from the Book records themselves at load time: every
// featured story, newest first, with no cap — a title the owner features is a
// slide. Nothing is cached or listed, so a replaced cover shows on the next page
// view without a redeploy, and unfeaturing a title takes it off the hero straight
// away.
async function loadHeroBooks() {
  const slides = [];
  let cursor;
  for (let page = 0; page < 8; page += 1) {
    const result = await base44.entities.Book.filter(
      { isPublished: true, featured: true },
      { sort: "-updated_date", limit: HERO_PAGE, ...(cursor ? { cursor } : {}) }
    );
    (result?.items || []).forEach((book) => {
      // An archived copy is published but never a slide.
      if (isArchivedDuplicate(book)) return;
      if (hasCover(book) && isHeroStory(book)) slides.push(book);
    });
    if (!result?.has_more || !result?.next_cursor) break;
    cursor = result.next_cursor;
  }
  if (slides.length >= HERO_MIN_SLIDES) return slides;

  // Fewer than three featured stories: top up with the most recently updated
  // published stories that have artwork, so the hero always has something to turn.
  const recent = await base44.entities.Book.filter(
    { isPublished: true },
    { sort: "-updated_date", limit: 40 }
  );
  const seen = new Set(slides.map((book) => book.id));
  for (const book of recent?.items || []) {
    if (slides.length >= HERO_MIN_SLIDES) break;
    if (seen.has(book.id) || isArchivedDuplicate(book) || !hasCover(book) || !isHeroStory(book)) continue;
    seen.add(book.id);
    slides.push(book);
  }
  return slides;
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