import React, { useEffect, useMemo, useState } from "react";
import { applySeo } from "@/lib/seo";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Link2, Search, SlidersHorizontal, X, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { withRetry } from "@/lib/visitCache";
import LoadError from "@/components/shared/LoadError";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import JustRightRow from "@/components/books/JustRightRow";
import LibraryFilterPanel from "@/components/books/LibraryFilterPanel";
import QuickFilters from "@/components/books/QuickFilters";
import ColoringBooksButton from "@/components/shared/ColoringBooksButton";
import BrowseShortcuts from "@/components/books/BrowseShortcuts";
import { useToast } from "@/components/ui/use-toast";
import { BOOK_SORTS, ageBandsFor, filterBooks, priceOptions, sortBooks } from "@/lib/bookFilters";
import { bookInLanguage, languageCountsOf } from "@/lib/languages";
import { OCCASIONS, booksForOccasion } from "@/lib/occasions";
import useTeacherAccess from "@/hooks/useTeacherAccess";

const PAGE_SIZE = 24;

// Every filter key in the URL and the state bucket it fills.
const BUCKETS = {
  age: "ages",
  theme: "themes",
  skill: "skills",
  format: "formats",
  length: "lengths",
  series: "series",
  level: "levels",
  category: "categories",
  price: "prices",
  standard: "standards",
  language: "languages",
};
const FILTER_KEYS = Object.keys(BUCKETS);

// The public book library: every published title, searchable as you type and
// filterable by age, category, price, theme, reading length and series, with a
// sort control for the grid. Active filters live in the URL so a filtered view
// can be shared as a link.
export default function BooksLibrary() {
  React.useEffect(() => {
    applySeo({
      title: "Children's book library & read-along stories",
      description:
        "Browse original picture books and chapter books by theme, age, category and price, with read-along narration for ages 3 to 12.",
      path: "/books",
    });
  }, []);
  const { setting, loading: settingLoading } = useSiteSetting();
  const [params, setParams] = useSearchParams();
  const [books, setBooks] = useState([]);
  const [seriesNames, setSeriesNames] = useState([]);
  const [loading, setLoading] = useState(true);
  // A request that failed is not an empty library: it says so and offers a retry.
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // A link can ask for an order ("New this week" opens newest first); anything
  // else falls back to the catalogue's own default.
  const [sort, setSort] = useState(() => {
    const wanted = new URLSearchParams(window.location.search).get("sort");
    return BOOK_SORTS.some((s) => s.id === wanted) ? wanted : "newest";
  });
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    (async () => {
      // The book list is retried with a growing wait before the page admits it
      // could not load; the series names only label the filter, so they fail soft.
      const [rows, series] = await Promise.all([
        withRetry(() => base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500)).catch(
          () => null
        ),
        base44.entities.Series.list("order", 50).catch(() => []),
      ]);
      if (cancelled) return;
      setBooks(rows || []);
      setSeriesNames(series || []);
      setLoadFailed(!rows);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const state = {
    ages: params.getAll("age"),
    themes: params.getAll("theme"),
    skills: params.getAll("skill"),
    formats: params.getAll("format"),
    lengths: params.getAll("length"),
    series: params.getAll("series"),
    levels: params.getAll("level"),
    categories: params.getAll("category"),
    prices: params.getAll("price"),
    standards: params.getAll("standard"),
    languages: params.getAll("language"),
    query: params.get("q") || "",
    occasion: params.get("occasion") || "",
  };

  // How many published titles sit in each language, so the filter can say.
  const languageTotals = useMemo(() => languageCountsOf(books, bookInLanguage), [books]);

  // The age bands and price options come from the catalogue itself: a band is
  // offered only while at least five books sit in it, and a price only while a
  // book is really sold at it. A filter can therefore never lead to an empty
  // grid, and no price in the catalogue is left out.
  const ageBands = useMemo(() => ageBandsFor(books), [books]);
  const priceFilters = useMemo(() => priceOptions(books), [books]);

  const seriesOptions = useMemo(
    () =>
      seriesNames
        .filter((s) => s.slug || s.name)
        .map((s) => ({ value: s.slug || s.name, label: s.name })),
    [seriesNames]
  );

  // A book records its series by that series' id, while the filter keeps the
  // readable slug in the URL — so a selected series is resolved before matching.
  const seriesIdOf = useMemo(() => {
    const map = {};
    seriesNames.forEach((s) => {
      if (!s.id) return;
      if (s.slug) map[s.slug] = s.id;
      if (s.name) map[s.name] = s.id;
    });
    return map;
  }, [seriesNames]);

  // Books carry their series by id; the readable name is attached here so the
  // search box can match a series title as well as its books.
  const booksWithSeries = useMemo(() => {
    if (!seriesNames.length) return books;
    const nameOf = {};
    seriesNames.forEach((s) => {
      if (s.id) nameOf[s.id] = s.name || "";
    });
    return books.map((book) => ({ ...book, seriesName: nameOf[book.series] || "" }));
  }, [books, seriesNames]);

  // A verified teacher can narrow the library by a standard a book has been
  // approved for. The links are read once and turned into a code → book ids map.
  const { isTeacher } = useTeacherAccess();
  const [standardOptions, setStandardOptions] = useState([]);
  const [booksByCode, setBooksByCode] = useState({});

  useEffect(() => {
    if (!isTeacher) {
      setStandardOptions([]);
      setBooksByCode({});
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const [links, standards] = await Promise.all([
        base44.entities.BookStandard
          .filter({ status: "approved" }, "-created_date", 1000)
          .catch(() => []),
        base44.entities.Standard.list("-created_date", 200).catch(() => []),
      ]);
      const byStandard = {};
      (links || []).forEach((link) => {
        if (!byStandard[link.standard_id]) byStandard[link.standard_id] = new Set();
        byStandard[link.standard_id].add(link.book_id);
      });
      const options = [];
      const codeToBooks = {};
      (standards || []).forEach((standard) => {
        const books = byStandard[standard.id];
        if (!books || books.size === 0) return;
        options.push({ value: standard.code, label: `${standard.code} · ${standard.grade}` });
        codeToBooks[standard.code] = books;
      });
      options.sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }));
      if (!cancelled) {
        setStandardOptions(options);
        setBooksByCode(codeToBooks);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isTeacher]);

  const standardScoped = useMemo(() => {
    if (state.standards.length === 0) return booksWithSeries;
    const allowed = new Set();
    state.standards.forEach((code) => {
      (booksByCode[code] || []).forEach((id) => allowed.add(id));
    });
    return booksWithSeries.filter((book) => allowed.has(book.id));
  }, [booksWithSeries, booksByCode, state.standards.join(",")]);

  const filtered = useMemo(
    () =>
      booksForOccasion(
        sortBooks(
          filterBooks(standardScoped, {
            ...state,
            series: state.series.map((v) => seriesIdOf[v] || v),
          }),
          sort
        ),
        state.occasion
      ),
    [standardScoped, seriesIdOf, sort, params.toString()]
  );

  const hasActive =
    FILTER_KEYS.some((k) => state[BUCKETS[k]].length > 0) ||
    state.query.trim() !== "" ||
    state.occasion !== "";

  const writeParams = (key, values) => {
    const next = new URLSearchParams(params);
    next.delete(key);
    values.forEach((v) => next.append(key, v));
    setParams(next, { replace: true });
    setVisible(PAGE_SIZE);
  };

  const onToggle = (key, value) => {
    const current = state[BUCKETS[key]];
    writeParams(key, current.includes(value) ? current.filter((v) => v !== value) : [...current, value]);
  };

  // The quick dropdowns pick one value at a time, so choosing replaces that
  // filter's selection rather than adding to it.
  const onSet = (key, value) => writeParams(key, value ? [value] : []);

  const onQuery = (q) => {
    const next = new URLSearchParams(params);
    if (q) next.set("q", q);
    else next.delete("q");
    setParams(next, { replace: true });
    setVisible(PAGE_SIZE);
  };

  const clearAll = () => {
    const next = new URLSearchParams(params);
    FILTER_KEYS.forEach((k) => next.delete(k));
    next.delete("q");
    next.delete("occasion");
    setParams(next, { replace: true });
    setVisible(PAGE_SIZE);
  };

  // The filtered view lives entirely in the address, so sharing it is copying it.
  const copyViewLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: "Link copied", description: "Paste it anywhere to open this exact view." });
    } catch {
      toast({
        title: "Copy it from the address bar",
        description: "This browser would not let the page copy the link for you.",
      });
    }
  };

  if (settingLoading) return <PageLoader />;

  const shown = filtered.slice(0, visible);
  const panel = (
    <LibraryFilterPanel
      state={state}
      onToggle={onToggle}
      onClear={clearAll}
      hasActive={hasActive}
      seriesOptions={seriesOptions}
      standardOptions={standardOptions}
      languageCounts={languageTotals}
      ageBands={ageBands}
      priceFilters={priceFilters}
    />
  );

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Library</span>
        </nav>

        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">The Library</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          Every story we publish, with a Read for Me read-along, vocabulary, thinking questions and a note for
          parents.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {loading
            ? "Loading…"
            : loadFailed
              ? "This didn't load. Try again."
              : `${filtered.length} ${filtered.length === 1 ? "book" : "books"}`}
        </p>
        {state.occasion && (
          <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
            {(OCCASIONS.find((o) => o.key === state.occasion) || {}).label || "Occasion"}
            <button
              type="button"
              onClick={() => {
                writeParams("occasion", []);
              }}
              className="font-semibold underline underline-offset-2"
            >
              Clear
            </button>
          </p>
        )}
        <div className="mt-5">
          <ColoringBooksButton />
        </div>

        <div className="mt-8 grid lg:grid-cols-[260px_1fr] gap-8">
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 soft-shadow">{panel}</div>
          </aside>

          <div>
            <JustRightRow books={books} />

            <QuickFilters
              state={state}
              onSet={onSet}
              ageBands={ageBands}
              seriesOptions={seriesOptions}
            />

            <div className="relative mb-6">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                value={state.query}
                onChange={(e) => onQuery(e.target.value)}
                placeholder="Search by title, character, author, series or theme…"
                aria-label="Search the library"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold"
                >
                  <SlidersHorizontal className="w-4 h-4" /> Filters
                  {hasActive && <span className="w-2 h-2 rounded-full bg-accent" />}
                </button>
                {/* Every filter lives in the address, so the filtered view can
                    be handed to someone else as a link. */}
                {hasActive && (
                  <>
                    <button
                      onClick={copyViewLink}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent"
                    >
                      <Link2 className="w-4 h-4" /> Copy link
                    </button>
                    <button onClick={clearAll} className="text-sm font-semibold text-primary hover:text-accent">
                      Clear filters
                    </button>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="library-sort" className="text-sm text-muted-foreground hidden sm:block">
                  Sort by
                </label>
                <select
                  id="library-sort"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setVisible(PAGE_SIZE);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-foreground outline-none focus:border-primary cursor-pointer"
                >
                  {BOOK_SORTS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-80 rounded-2xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : loadFailed ? (
              <LoadError noun="library" onRetry={() => setReloadKey((k) => k + 1)} />
            ) : shown.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
                <BookOpen className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
                {/* "No results" only when a filter is really switched on. */}
                <p className="text-muted-foreground mb-4">
                  {Object.values(state).some((v) => (Array.isArray(v) ? v.length > 0 : !!v))
                    ? "No books match these filters yet."
                    : "No books are listed in the library yet."}
                </p>
                {Object.values(state).some((v) => (Array.isArray(v) ? v.length > 0 : !!v)) && (
                  <button
                    onClick={clearAll}
                    className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {shown.map((book) => (
                    <BookTile key={book.id} book={book} />
                  ))}
                </div>
                {visible < filtered.length && (
                  <div className="mt-10 text-center">
                    <button
                      onClick={() => setVisible((v) => v + PAGE_SIZE)}
                      className="px-6 py-3 rounded-xl bg-card border border-border font-semibold hover:border-primary transition-colors"
                    >
                      Load more books
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* The "Browse by theme and age" shortcuts, kept on this one catalogue
            page instead of a separate address. */}
        <BrowseShortcuts books={books} />
      </div>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative flex h-[85vh] w-full flex-col rounded-t-3xl bg-background soft-shadow-lg">
            <div className="border-b border-border p-4">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Filters</h3>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center"
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-5">{panel}</div>
            <div className="border-t border-border p-4">
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-full px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
              >
                Show {filtered.length} {filtered.length === 1 ? "book" : "books"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}