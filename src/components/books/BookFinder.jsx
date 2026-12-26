import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCard from "@/components/shared/BookCard";
import BookFilterChips from "@/components/books/BookFilterChips";
import { filterBooks } from "@/lib/bookFilters";
import { bookInLanguage, languageCountsOf } from "@/lib/languages";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";

const KEYS = {
  age: "ages",
  theme: "themes",
  skill: "skills",
  format: "formats",
  series: "series",
  language: "languages",
};

// A self-contained "find a book" block: search, combinable filters, a live
// result count, a shareable URL and a slide-up filter panel on phones. Used on
// the home catalogue and on Browse; the Library has the same filters in its
// sidebar.
export default function BookFinder({
  books: givenBooks,
  limit = 8,
  viewAllTo = "/books",
  title = "Find a book",
  subheading,
  showHeading = true,
}) {
  const [params, setParams] = useSearchParams();
  const [books, setBooks] = useState(givenBooks || []);
  // The result count is only shown once the catalogue has loaded: a "0 books"
  // line while the query is still in flight would be a false zero.
  const [loaded, setLoaded] = useState(Boolean(givenBooks));
  const [seriesList, setSeriesList] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Series.list("order", 50)
      .then((rows) => {
        if (!cancelled) setSeriesList(rows || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (givenBooks) {
      setBooks(givenBooks);
      setLoaded(true);
      return;
    }
    let cancelled = false;
    (async () => {
      // Every published book, so the result count on this page is the whole
      // catalogue's count and can never be a truncated slice of it.
      const rows = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []);
      if (cancelled) return;
      setBooks(withoutRestrictedBooks(withoutArchivedDuplicates(rows)));
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [givenBooks]);

  const state = {
    ages: params.getAll("age"),
    themes: params.getAll("theme"),
    skills: params.getAll("skill"),
    formats: params.getAll("format"),
    series: params.getAll("series"),
    languages: params.getAll("language"),
    query: params.get("q") || "",
  };

  // How many titles sit in each language, so an option can say how much is there.
  const languageTotals = useMemo(() => languageCountsOf(books, bookInLanguage), [books]);

  const seriesOptions = useMemo(
    () => seriesList.filter((s) => s.slug || s.name).map((s) => ({ value: s.slug || s.name, label: s.name })),
    [seriesList]
  );

  // A book stores its series by record id; the URL keeps the readable slug.
  const seriesIdOf = useMemo(() => {
    const map = {};
    seriesList.forEach((s) => {
      if (!s.id) return;
      if (s.slug) map[s.slug] = s.id;
      if (s.name) map[s.name] = s.id;
    });
    return map;
  }, [seriesList]);

  const withSeries = useMemo(() => {
    if (!seriesList.length) return books;
    const nameOf = {};
    seriesList.forEach((s) => {
      if (s.id) nameOf[s.id] = s.name || "";
    });
    return books.map((b) => ({ ...b, seriesName: nameOf[b.series] || "" }));
  }, [books, seriesList]);

  const filtered = useMemo(
    () =>
      filterBooks(withSeries, {
        ...state,
        series: state.series.map((v) => seriesIdOf[v] || v),
      }),
    [withSeries, seriesIdOf, params.toString()]
  );

  const activeCount = Object.keys(KEYS).reduce((n, k) => n + state[KEYS[k]].length, 0) + (state.query ? 1 : 0);

  const write = (mutate) => {
    const next = new URLSearchParams(params);
    mutate(next);
    setParams(next, { replace: true });
  };

  const onToggle = (key, value) => {
    const bucket = KEYS[key];
    const current = state[bucket];
    const values = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    write((next) => {
      next.delete(key);
      values.forEach((v) => next.append(key, v));
    });
  };

  const onQuery = (q) => write((next) => (q ? next.set("q", q) : next.delete("q")));

  const clearAll = () =>
    write((next) => {
      Object.keys(KEYS).forEach((k) => next.delete(k));
      next.delete("q");
    });

  const chips = (
    <BookFilterChips
      state={state}
      onToggle={onToggle}
      seriesOptions={seriesOptions}
      languageCounts={languageTotals}
    />
  );
  const shown = filtered.slice(0, limit);

  return (
    <div>
      {showHeading ? (
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-foreground text-balance">{title}</h2>
            {subheading && <p className="mt-1 text-muted-foreground">{subheading}</p>}
          </div>
          {loaded && (
            <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
              {filtered.length} {filtered.length === 1 ? "book" : "books"}
            </p>
          )}
        </div>
      ) : (
        loaded && (
          <p className="mb-4 text-sm font-semibold text-muted-foreground" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "book" : "books"} match your filters
          </p>
        )
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={state.query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search title, character, author or theme…"
            aria-label="Search books"
            className="w-full h-12 pl-10 pr-4 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="lg:hidden inline-flex items-center gap-2 h-12 px-4 rounded-xl border border-border bg-card text-sm font-semibold"
        >
          <SlidersHorizontal className="w-4 h-4" /> Filters
          {activeCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-accent text-accent-foreground text-xs">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div className="hidden lg:block mt-5 rounded-2xl border border-border bg-card p-5 soft-shadow">
        {chips}
        {activeCount > 0 && (
          <button onClick={clearAll} className="mt-4 text-sm font-semibold text-primary hover:text-accent">
            Clear all filters
          </button>
        )}
      </div>

      {!loaded ? null : shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center">
          <BookOpen className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-muted-foreground">No books match these filters yet.</p>
        </div>
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {shown.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}

      {filtered.length > shown.length && (
        <div className="mt-6">
          <Link
            to={`${viewAllTo}?${params.toString()}`}
            className="inline-flex items-center gap-2 font-semibold text-primary hover:text-accent"
          >
            See all {filtered.length} matching books in the Library →
          </Link>
        </div>
      )}

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} />
          <div className="relative flex h-[85vh] w-full flex-col rounded-t-3xl bg-background soft-shadow-lg">
            <div className="border-b border-border p-4">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Filters</h3>
                <button
                  onClick={() => setOpen(false)}
                  className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center"
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-5">{chips}</div>
            <div className="border-t border-border p-4">
              <button
                onClick={() => setOpen(false)}
                className="w-full px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
              >
                {loaded
                  ? `Show ${filtered.length} ${filtered.length === 1 ? "book" : "books"}`
                  : "Show books"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}