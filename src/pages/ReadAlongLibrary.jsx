import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Search, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ReadAlongLibraryCard from "@/components/readalong/ReadAlongLibraryCard";
import { hasText } from "@/lib/homeUtils";

const PAGE_SIZE = 12;

// Derives age-band filter chips from the actual ageRange values present in
// the queried books, then adds "All" and "Free" as special filters.
function buildAgeBands(books) {
  const bands = new Set();
  for (const b of books) {
    if (hasText(b.ageRange)) bands.add(b.ageRange.trim());
  }
  return Array.from(bands).sort();
}

export default function ReadAlongLibrary() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeBand, setActiveBand] = useState("all"); // all | free | <ageRange>
  const [searchQuery, setSearchQuery] = useState("");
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

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (activeBand === "free" && !(b.isFree || b.price === 0)) return false;
      if (activeBand !== "all" && activeBand !== "free" && b.ageRange !== activeBand) return false;
      if (q && !String(b.title || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [books, activeBand, searchQuery]);

  const shown = filtered.slice(0, visible);

  const filterChips = [
    { key: "all", label: "All" },
    { key: "free", label: "Free" },
    ...ageBands.map((b) => ({ key: b, label: b })),
  ];

  const selectBand = (key) => {
    setActiveBand(key);
    setVisible(PAGE_SIZE);
  };

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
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

        {/* Filter row */}
        <div className="mt-8 flex flex-wrap items-center gap-2">
          {filterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => selectBand(chip.key)}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${
                activeBand === chip.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:border-primary hover:text-primary"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative mt-5 mb-8">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Search by title…"
            aria-label="Search read-along books by title"
            className="w-full sm:max-w-md pl-11 pr-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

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
              onClick={() => { setActiveBand("all"); setSearchQuery(""); setVisible(PAGE_SIZE); }}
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