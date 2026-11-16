import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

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
    if (seen.has(book.id) || !hasCover(book) || !isHeroStory(book)) continue;
    seen.add(book.id);
    slides.push(book);
  }
  return slides;
}

// Only what the home page still shows: the admin's own copy, the story-book
// covers the hero scrolls, and the numbers the hero and the books link quote.
export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    books: [],
    freeBook: null,
    publishedBookCount: 0,
    coloringBookCount: 0,
    digitalBookCount: 0,
    libraryBookCount: 0,
    printablesCount: 0,
    safetyCount: 0,
    ageMin: null,
    ageMax: null,
    rating: { average: 0, count: 0 },
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [setting, freeBooks, heroBooks, counts] = await Promise.all([
        safe(base44.entities.SiteSetting.list().then((settings) => settings[0] || null), null),
        // The free-reading button still opens the catalogue's own free title.
        safe(base44.entities.Book.filter({ isFree: true, isPublished: true }, "sortOrder", 10), []),
        // The hero's own query — see loadHeroBooks above.
        safe(loadHeroBooks(), []),
        fetchCatalogCounts(),
      ]);
      if (cancelled) return;
      const freeList = Array.isArray(freeBooks) ? freeBooks : [];
      const freeBook =
        freeList.find((b) => b.readAlongEnabled !== false) || freeList[0] || null;
      setState({
        setting,
        books: heroBooks,
        freeBook,
        publishedBookCount: counts.stories,
        coloringBookCount: counts.coloringBooks,
        digitalBookCount: counts.digitalBooks,
        libraryBookCount: counts.libraryBooks,
        printablesCount: counts.printables,
        safetyCount: counts.safetySheets,
        ageMin: counts.ageMin,
        ageMax: counts.ageMax,
        rating: counts.rating,
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { ...state, loading };
}