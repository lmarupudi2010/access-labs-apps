import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ReadAlongLibraryCard from "@/components/readalong/ReadAlongLibraryCard";
import ReadAlongFilters from "@/components/readalong/ReadAlongFilters";
import OfflineDownloadsPanel from "@/components/pwa/OfflineDownloadsPanel";
import { ageMatches, parseAgeRange } from "@/lib/ageMatch";
import { hasText } from "@/lib/homeUtils";

const PAGE_SIZE = 12;

const BAND_WIDTH = 3;

// Groups the catalog's free-text age ranges ("Ages 3-7", "Ages 4-8"…) into
// readable three-year bands, so a parent picks their child's age instead of
// choosing between overlapping labels. A book shows in every band its range
// overlaps, and bands with no books are dropped.
function buildAgeBands(books) {
  const ranges = books.map((b) => parseAgeRange(b.ageRange)).filter(Boolean);
  if (ranges.length === 0) return [];
  const min = Math.floor(Math.min(...ranges.map((r) => r[0])) / BAND_WIDTH) * BAND_WIDTH;
  const max = Math.max(...ranges.map((r) => r[1]));
  const bands = [];
  for (let start = min; start <= max; start += BAND_WIDTH) {
    const range = `${start}-${start + BAND_WIDTH - 1}`;
    bands.push({ key: `band:${range}`, range, label: `Ages ${range}` });
  }
  return bands.filter((band) => books.some((b) => ageMatches(b.ageRange, band.range)));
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
  const topics = new Set();
  for (const b of books) {
    if (!hasText(b.themes)) continue;
    for (const part of b.themes.split(/[,;]/)) {
      const topic = part.trim();
      if (topic) topics.add(topic);
    }
  }
  return Array.from(topics).sort((a, b) => a.localeCompare(b));
}

function bookTopics(book) {
  return String(book.themes || "")
    .split(/[,;]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function matchesTopic(book, topic) {
  const wanted = topic.toLowerCase();
  return bookTopics(book).some((t) => t.toLowerCase() === wanted);
}

function matchesQuery(book, q) {
  return [book.title, book.themes, book.description, book.ageRange]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

export default function ReadAlongLibrary() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeBand, setActiveBand] = useState("all"); // all | free | <ageRange>
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    base44.entities.Book
      .filter({ readAlongEnabled: true, isPublished: true }, "sortOrder", 200)
      .then((rows) => {
        if (!cancelled) {
          setBooks(rows || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBooks([]);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  const ageBands = useMemo(() => buildAgeBands(books), [books]);
  const topics = useMemo(() => buildTopics(books), [books]);
  const categories = useMemo(() => buildCategories(books), [books]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const band = ageBands.find((b) => b.key === activeBand);
    return books.filter((b) => {
      if (activeBand === "free" && b.isFree !== true) return false;
      if (band && !ageMatches(b.ageRange, band.range)) return false;
      if (activeTopic && !matchesTopic(b, activeTopic)) return false;
      if (activeCategory && b.category !== activeCategory) return false;
      if (q && !matchesQuery(b, q)) return false;
      return true;
    });
  }, [books, ageBands, activeBand, activeTopic, activeCategory, searchQuery]);

  const shown = filtered.slice(0, visible);

  const filterChips = [
    { key: "all", label: "All" },
    { key: "free", label: "Free" },
    ...ageBands.map((b) => ({ key: b.key, label: b.label })),
  ];

  const selectBand = (key) => {
    setActiveBand(key);
    setVisible(PAGE_SIZE);
  };

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Read-along library",
        description:
          "Every book with read-along narration in one place. Pick a title and listen, or read it yourself.",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Read-Along Library</span>
        </nav>

        <div className="flex items-center gap-3">
          <Headphones className="w-8 h-8 text-accent" strokeWidth={2} />
          <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Read-Along Library</h1>
        </div>
        <p className="mt-2 text-muted-foreground">
          {loading ? "Loading…" : `${books.length} read-along book${books.length === 1 ? "" : "s"}`}
        </p>

        {/* Books kept on this device, with their size and a Remove action. */}
        <OfflineDownloadsPanel />

        {/* Age chips, topic filter, search */}
        <ReadAlongFilters
          chips={filterChips}
          activeBand={activeBand}
          onSelectBand={selectBand}
          query={searchQuery}
          onQueryChange={(value) => {
            setSearchQuery(value);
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
        />

        {/* Grid */}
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
              onClick={() => { setActiveBand("all"); setActiveTopic(""); setActiveCategory(""); setSearchQuery(""); setVisible(PAGE_SIZE); }}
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
    </PageShell>
  );
}