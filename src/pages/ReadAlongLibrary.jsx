import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, Headphones, Home } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ReadAlongLibraryCard from "@/components/readalong/ReadAlongLibraryCard";
import ReadAlongFilters from "@/components/readalong/ReadAlongFilters";
import OfflineDownloadsPanel from "@/components/pwa/OfflineDownloadsPanel";
import BookCover from "@/components/shared/BookCover";
import { bandForLowestAge } from "@/lib/ageBands";
import { LEVEL_BANDS, levelOf, matchesLevelBands } from "@/lib/readingLevels";
import { hasText } from "@/lib/homeUtils";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";
import { readAlongPath } from "@/lib/bookFilters";
import { readAlongCountLabel, readAlongLibraryBooks } from "@/lib/readAlongLibrary";
import { booksAddedThisWeek } from "@/lib/newBooks";
import { isStoryType } from "@/lib/bookType";
import { topicKey, uniqueTopics } from "@/lib/topicNames";
import { rankBookMatches } from "@/lib/searchRank";
import { withoutTeluguAdultHealth } from "@/lib/adultHealthGuide";
import { displayTitle } from "@/lib/displayTitle";

const PAGE_SIZE = 12;

// The Read shelf's age chips. Teens is the 13+ band. A book sits in the one band
// its lowest age falls in, the same rule the library filter uses.
const AGE_CHIPS = [
  { key: "all", label: "All" },
  { key: "3-5", label: "3–5" },
  { key: "6-8", label: "6–8" },
  { key: "9-12", label: "9–12" },
  { key: "13+", label: "Teens" },
];

// Card fields only. Full records carry story text, which this shelf never shows.
const STORY_FIELDS = [
  "id", "title", "slug", "author", "category", "bookType", "price", "isFree",
  "price_digital_usd", "price_digital_inr", "price_paper_usd", "price_paper_inr",
  "coverImageUrl", "amazon_url", "kindle_url", "readAlongEnabled", "readAlongUrl",
  "hasReadForMe", "catalogNumber", "catalog_number", "reading_level", "level_source", "readingLevel", "age_min",
  "age_max", "ageRange", "themes", "theme_tags", "description", "created_date",
  "isPublished", "member_book_ids", "pageCount",
];

// Every published book with a Read for Me edition, past the 200-row cap.
// The home page Read for Me count uses this same set.
async function loadReadAlongs() {
  const books = [];
  let cursor;
  do {
    const page = await base44.entities.Book.filter(
      { isPublished: true },
      { fields: STORY_FIELDS, sort: "id", limit: 200, ...(cursor ? { cursor } : {}) }
    );
    const items = page?.items || [];
    books.push(...items);
    cursor = page?.has_more ? page.next_cursor : null;
    if (!items.length) break;
  } while (cursor);
  const visible = withoutTeluguAdultHealth(withoutRestrictedBooks(books));
  return {
    editions: readAlongLibraryBooks(visible),
    // New stories this week are listed even before a Read for Me flag is set.
    recentStories: visible.filter((book) => isStoryType(book) && book.readAlongEnabled !== false),
  };
}

function storiesAddedThisWeek(books, now = Date.now()) {
  return booksAddedThisWeek(books, now);
}

// Book types (Picture Book, Chapter Book, Anthology) present in the library.
function buildCategories(books) {
  const categories = new Set();
  for (const b of books) {
    if (hasText(b.category)) categories.add(b.category.trim());
  }
  return Array.from(categories).sort((a, b) => a.localeCompare(b));
}

// Topic options come from the themes each book carries (comma/semicolon
// separated), so the list always reflects the real catalog.
function buildTopics(books) {
  const topics = [];
  for (const b of books) {
    if (!hasText(b.themes)) continue;
    for (const part of b.themes.split(/[,;]/)) {
      const topic = part.trim();
      if (topic) topics.push(topic);
    }
  }
  return uniqueTopics(topics);
}

// Reading-level bands offered only where books actually sit, named the way a
// parent reads them ("Early Reader"), not by number.
function buildLevels(books) {
  return LEVEL_BANDS.filter((band) => books.some((b) => matchesLevelBands(levelOf(b), [band.id])));
}

function bookTopics(book) {
  return String(book.themes || "")
    .split(/[,;]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function matchesTopic(book, topic) {
  const wanted = topicKey(topic);
  return bookTopics(book).some((t) => topicKey(t) === wanted);
}

function matchesQuery(book, q) {
  return [book.title, book.author, book.category, book.bookType, book.themes, book.description, book.ageRange]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

export default function ReadAlongLibrary() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { counts } = useCatalogCounts();
  const [books, setBooks] = useState([]);
  const [recentStories, setRecentStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeBand, setActiveBand] = useState("all");
  const [freeOnly, setFreeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeLevel, setActiveLevel] = useState("");
  const [activeTopic, setActiveTopic] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadReadAlongs()
      .then((rows) => {
        if (!cancelled) {
          setBooks(rows.editions);
          setRecentStories(rows.recentStories);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBooks([]);
          setRecentStories([]);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  const levels = useMemo(() => buildLevels(books), [books]);
  const topics = useMemo(() => buildTopics(books), [books]);
  const categories = useMemo(() => buildCategories(books), [books]);
  const newThisWeek = useMemo(() => storiesAddedThisWeek(recentStories), [recentStories]);
  const readAlongTotal = !loading ? books.length : counts?.readAlongEditions;
  const storyLabel = readAlongCountLabel(readAlongTotal) || "Read for Me editions";

  const showAllStories = () => {
    setActiveBand("all");
    setFreeOnly(false);
    setSearchQuery("");
    setActiveLevel("");
    setActiveTopic("");
    setActiveCategory("");
    setVisible(PAGE_SIZE);
    document.getElementById("stories")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = books.filter((b) => {
      if (freeOnly && b.isFree !== true) return false;
      if (activeBand !== "all" && bandForLowestAge(b) !== activeBand) return false;
      if (activeLevel && !matchesLevelBands(levelOf(b), [activeLevel])) return false;
      if (activeTopic && !matchesTopic(b, activeTopic)) return false;
      if (activeCategory && b.category !== activeCategory) return false;
      if (q && !matchesQuery(b, q)) return false;
      return true;
    });
    return q ? rankBookMatches(matched, searchQuery) : matched;
  }, [books, activeBand, freeOnly, activeLevel, activeTopic, activeCategory, searchQuery]);

  const shown = filtered.slice(0, visible);

  const filterChips = AGE_CHIPS;

  const selectBand = (key) => {
    setActiveBand(key);
    setVisible(PAGE_SIZE);
  };

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Read-Along Library",
        description:
          "Every published book with a Read for Me edition. Paid titles show a lock until a plan or a purchase opens them.",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Read</span>
        </nav>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Home className="w-4 h-4" /> Go home
          </Link>
          <Link
            to="/books?format=fiction"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card text-sm font-semibold text-foreground hover:border-primary/40 transition-colors"
          >
            <BookOpen className="w-4 h-4" /> Books
          </Link>
        </div>

        <div className="mt-8 flex items-center gap-3">
          <Headphones className="w-8 h-8 text-accent" strokeWidth={2} />
          <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Read-Along Library</h1>
        </div>
        <p className="mt-2 text-muted-foreground">
          {loading
            ? "Loading…"
            : `${storyLabel}. Every published book with a Read for Me edition is listed here. Paid titles show a lock.`}
        </p>
        <button
          type="button"
          onClick={showAllStories}
          className="mt-5 inline-flex items-center px-6 py-3.5 rounded-xl bg-primary text-primary-foreground text-lg font-bold hover:bg-primary/90 transition-colors"
        >
          {storyLabel}
        </button>

        <section id="new-this-week" aria-labelledby="new-this-week-heading" className="mt-10">
          <h2 id="new-this-week-heading" className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
            New this week
          </h2>
          {newThisWeek.length > 0 && (
            <div className="hide-scrollbar mt-4 -mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
              {newThisWeek.map((book) => (
                <Link
                  key={book.id}
                  to={readAlongPath(book)}
                  className="group w-36 shrink-0 snap-start sm:w-40"
                >
                  <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-border bg-muted">
                    <BookCover record={book} title={displayTitle(book.title)} />
                  </div>
                  <p className="mt-2 text-xs font-bold text-primary">Open the story</p>
                  <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary">
                    {displayTitle(book.title)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Books kept on this device, with their size and a Remove action. */}
        <OfflineDownloadsPanel />

        {/* Age chips, Free, search */}
        <ReadAlongFilters
          chips={filterChips}
          activeBand={activeBand}
          onSelectBand={selectBand}
          query={searchQuery}
          onQueryChange={(value) => {
            setSearchQuery(value);
            setVisible(PAGE_SIZE);
          }}
          levels={levels}
          activeLevel={activeLevel}
          onLevelChange={(level) => {
            setActiveLevel(level);
            setVisible(PAGE_SIZE);
          }}
          topics={topics}
          activeTopic={activeTopic}
          onTopicChange={(topic) => {
            setActiveTopic(topic);
            setVisible(PAGE_SIZE);
          }}
          categories={categories}
          activeCategory={activeCategory}
          onCategoryChange={(category) => {
            setActiveCategory(category);
            setVisible(PAGE_SIZE);
          }}
          freeOnly={freeOnly}
          onToggleFree={() => {
            setFreeOnly((value) => !value);
            setVisible(PAGE_SIZE);
          }}
        />

        {/* Grid */}
        <div id="stories">
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <p className="text-muted-foreground mb-4">No read-along books match your filters.</p>
            <button
              type="button"
              onClick={() => { setActiveBand("all"); setFreeOnly(false); setActiveLevel(""); setActiveTopic(""); setActiveCategory(""); setSearchQuery(""); setVisible(PAGE_SIZE); }}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {shown.map((book) => (
                <ReadAlongLibraryCard key={book.id} book={book} />
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="px-6 py-3 rounded-xl bg-card border border-border font-semibold hover:border-primary transition-colors"
                >
                  Load More
                </button>
              </div>
            )}
          </>
        )}
        </div>
      </div>
    </PageShell>
  );
}