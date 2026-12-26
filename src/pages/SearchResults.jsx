import React, { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, ArrowLeft, BookOpen, Smartphone, FileText, ShieldCheck, Package, Palette } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookCard from "@/components/shared/BookCard";
import SafetyPrintableCard from "@/components/safety/SafetyPrintableCard";
import DigitalProductCard from "@/components/shared/DigitalProductCard";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { categoryLabel } from "@/lib/categoryLabels";
import { appSlug } from "@/lib/addressSlugs";
import { filterByTerm } from "@/lib/searchCatalog";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { isRestrictedBook } from "@/lib/restrictedBooks";
import { FORMATS, filterBooks, hasReadAlong, readAlongPath } from "@/lib/bookFilters";
import { ageText } from "@/lib/ageBands";
import { levelBadgeText, levelOf } from "@/lib/readingLevels";
import SearchBookFilters from "@/components/search/SearchBookFilters";
import { matchesReadingLevel } from "@/lib/bookLevelFacts";
import BookCountNote from "@/components/shared/BookCountNote";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import { coloringBookPath, searchColoringPacks } from "@/lib/coloringPilot";
import { closeTitles } from "@/lib/searchFuzzy";
import { columnForPrintable } from "@/lib/freePrintableColumns";
import { adultShelfOpen, withoutTeluguAdultHealth } from "@/lib/adultHealthGuide";
import { displayTitle } from "@/lib/displayTitle";

const EMPTY_RESULTS = { books: [], safety: [], printables: [], digital: [], apps: [] };
// Search reads every published book, in pages of 500, so a misspelling is not
// left behind Load more.
const BOOK_BATCH = 500;

async function loadAllPublishedBooks() {
  const books = [];
  let cursor;
  do {
    const page = await base44.entities.Book.filter(
      { isPublished: true },
      { sort: "sortOrder", limit: BOOK_BATCH, ...(cursor ? { cursor } : {}) }
    );
    books.push(...bookPageItems(page));
    cursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
    if (!bookPageItems(page).length) break;
  } while (cursor);
  return books;
}

function bookPageItems(page) {
  if (Array.isArray(page)) return page;
  return page?.items || [];
}

function AppResultCard({ app }) {
  return (
    <Link
      to={`/apps/${appSlug(app)}`}
      className="group flex gap-4 rounded-2xl bg-card border border-border soft-shadow p-4 hover:-translate-y-0.5 transition-transform"
    >
      <div className="w-20 h-20 rounded-xl bg-muted overflow-hidden shrink-0">
        {app.imageUrl ? (
          <Image src={app.imageUrl} alt={`${app.name} preview`} className="w-full h-full object-cover" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <Smartphone className="w-7 h-7" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-foreground truncate">{app.name}</h3>
        {hasText(app.tagline) && <p className="text-sm text-muted-foreground line-clamp-2">{app.tagline}</p>}
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">App</span>
      </div>
    </Link>
  );
}

function PrintableResultCard({ p }) {
  return (
    <Link
      to={`/printables/${p.slug || p.id}`}
      className="group flex gap-4 rounded-2xl bg-card border border-border soft-shadow p-4 hover:-translate-y-0.5 transition-transform"
    >
      <div className="w-20 h-20 rounded-xl bg-muted overflow-hidden shrink-0">
        {p.imageUrl ? (
          <Image src={p.imageUrl} alt={`${p.title} preview`} className="w-full h-full object-cover" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <FileText className="w-7 h-7" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-foreground truncate">{p.title}</h3>
        {hasText(p.category) && <p className="text-sm text-muted-foreground">{categoryLabel(p.category)}</p>}
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">Printable</span>
      </div>
    </Link>
  );
}

export default function SearchResults() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const { setting, loading: settingLoading } = useSiteSetting();
  // The library's own total, so the search page quotes the same number as the
  // home page, the library and the footer.
  const { counts } = useCatalogCounts({ staleTime: 5 * 60 * 1000 });
  const [results, setResults] = useState(EMPTY_RESULTS);
  const [catalogBooks, setCatalogBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreBooks, setHasMoreBooks] = useState(false);
  const bookCursor = useRef(null);
  const seriesNames = useRef({});
  const seenCursors = useRef(new Set());
  const activeQuery = useRef(q);
  activeQuery.current = q;

  const withSeries = (rows) =>
    withoutArchivedDuplicates(rows).filter((book) => !isRestrictedBook(book)).map((book) => ({
      ...book,
      seriesName: seriesNames.current[book.series] || "",
    }));

  useEffect(() => {
    let cancelled = false;
    bookCursor.current = null;
    seenCursors.current = new Set();
    setHasMoreBooks(false);
    setLoadingMore(false);
    if (!hasText(q)) {
      setResults(EMPTY_RESULTS);
      setLoading(false);
      return;
    }
    setLoading(true);
    (async () => {
      const safe = (p, f) => p.catch(() => f);
      // Every catalogue a visitor can buy or print from is searched, so a term
      // like "fire" finds a safety sheet as readily as a story. Every published
      // book is read, so a small spelling mistake can still find the title.
      const [bookRows, safetyRows, printables, digital, apps, seriesRows] = await Promise.all([
        safe(loadAllPublishedBooks(), []),
        safe(base44.entities.SafetyPrintable.filter({ status: "published" }, "title", 300), []),
        safe(base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 300), []),
        safe(base44.entities.DigitalProduct.filter({ isPublished: true }, "sortOrder", 300), []),
        safe(base44.entities.App.filter({ isPublished: true }, "sortOrder", 200), []),
        safe(base44.entities.Series.list("order", 50), []),
      ]);
      if (cancelled) return;
      // A book records its series by id, so the readable name is attached here
      // for the series filter to show.
      const names = {};
      (seriesRows || []).forEach((s) => {
        if (s.id) names[s.id] = s.name || "";
      });
      seriesNames.current = names;
      bookCursor.current = null;
      setHasMoreBooks(false);
      // The archived copies are published but never listed, so a search finds
      // each title once, at its canonical record. Every published book is read,
      // so a misspelling is not left waiting behind Load more.
      const listedBooks = adultShelfOpen() ? withSeries(bookRows) : withoutTeluguAdultHealth(withSeries(bookRows));
      setCatalogBooks(listedBooks);
      setResults({
        books: filterByTerm("book", listedBooks, q),
        safety: filterByTerm("safety", safetyRows, q),
        printables: filterByTerm(
          "printable",
          (Array.isArray(printables) ? printables : printables?.items || []).filter((item) => columnForPrintable(item)),
          q
        ),
        digital: filterByTerm("digital", digital, q),
        apps: filterByTerm("app", apps, q),
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [q]);

  const loadMoreBooks = async () => {
    const cursor = bookCursor.current;
    if (!cursor || loadingMore) return;
    const term = activeQuery.current;
    setLoadingMore(true);
    try {
      const page = await base44.entities.Book.filter({ isPublished: true }, {
        sort: "sortOrder",
        limit: BOOK_BATCH,
        cursor,
      });
      if (activeQuery.current !== term) return;
      const nextCursor = page?.has_more ? page.next_cursor : null;
      if (nextCursor && seenCursors.current.has(nextCursor)) {
        bookCursor.current = null;
        setHasMoreBooks(false);
        return;
      }
      bookCursor.current = nextCursor || null;
      if (nextCursor) seenCursors.current.add(nextCursor);
      setHasMoreBooks(Boolean(nextCursor));
      const added = filterByTerm(
        "book",
        adultShelfOpen() ? withSeries(bookPageItems(page)) : withoutTeluguAdultHealth(withSeries(bookPageItems(page))),
        term
      );
      setResults((current) => {
        const seen = new Set(current.books.map((book) => book.id));
        return { ...current, books: [...current.books, ...added.filter((book) => !seen.has(book.id))] };
      });
    } catch {
      // The books already on the page stay. The button remains so the next
      // batch can be tried again.
    } finally {
      setLoadingMore(false);
    }
  };

  // Format filter: the same four formats the library offers. A story is found
  // whichever way it is sold — read-along only, paperback only, or both — and
  // every book result can still be opened in the reader.
  const activeFormat = FORMATS.find((f) => f.id === (params.get("format") || "")) || null;

  // Genre, age group, reading level and series narrow the book results. They live in the
  // address, so a refined view can be shared as a link.
  const filterState = {
    genres: params.getAll("genre"),
    ages: params.getAll("age"),
    levels: params.getAll("level"),
    labels: params.getAll("readingLevel"),
    series: params.getAll("series"),
  };
  const refinedBooks = filterBooks(results.books, {
    themes: filterState.genres,
    ages: filterState.ages,
    series: filterState.series,
  }).filter((book) => matchesReadingLevel(book, { bands: filterState.levels, labels: filterState.labels }));
  const bookResults = activeFormat ? refinedBooks.filter(activeFormat.match) : refinedBooks;
  const formatCounts = FORMATS.map((f) => ({ ...f, count: refinedBooks.filter(f.match).length }));

  const toggleFilter = (key, value) => {
    const next = new URLSearchParams(params);
    const current = next.getAll(key);
    next.delete(key);
    (current.includes(value) ? current.filter((v) => v !== value) : [...current, value]).forEach((v) =>
      next.append(key, v)
    );
    setParams(next);
  };

  const clearFilters = () => {
    const next = new URLSearchParams(params);
    ["genre", "age", "level", "readingLevel", "series"].forEach((key) => next.delete(key));
    setParams(next);
  };

  const selectFormat = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("format", id);
    else next.delete("format");
    next.set("q", q);
    setParams(next);
  };

  const coloringPacks = searchColoringPacks(q);
  const suggestions = closeTitles([...catalogBooks, ...coloringPacks], q);
  const total =
    bookResults.length +
    coloringPacks.length +
    results.safety.length +
    results.printables.length +
    results.digital.length +
    results.apps.length;

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Search books, apps and printables",
        description:
          "Search our picture books, family safety tools and free printables by title, theme or age — everything in one place.",
      }}
    >
      <article className="container-pad mx-auto max-w-pad py-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-5">
          <ArrowLeft className="w-4 h-4" /> Back home
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <Search className="w-6 h-6 text-primary" />
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">
            {hasText(q) ? <>Results for “{q}”</> : "Search"}
          </h1>
        </div>
        <p className="text-muted-foreground">
          {loading
            ? "Searching…"
            : hasText(q)
              ? `${total} ${total === 1 ? "result" : "results"} across books, coloring packs, safety printables, printables, downloads and apps`
              : "Enter a search term to find books, printables, downloads or apps."}
        </p>
        <BookCountNote counts={counts} className="mt-1" />

        <form
          key={q}
          onSubmit={(e) => {
            e.preventDefault();
            const val = e.currentTarget.elements.q.value.trim();
            setParams(val ? { q: val } : {});
          }}
          className="mt-6 flex gap-2 max-w-xl"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              defaultValue={q}
              autoFocus
              placeholder="Search by title or theme…"
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-card outline-none focus:border-primary transition-colors"
            />
          </div>
          <button type="submit" className="px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
            Search
          </button>
        </form>

        {!loading && hasText(q) && total === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <p className="text-muted-foreground">
              {`Nothing matched “${q}”. Try a theme like “kindness”, a topic like “fire”, or an author’s name.`}
            </p>
            {suggestions.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold text-foreground">Close titles</p>
                <ul className="mt-2 space-y-1">
                  {suggestions.map((item) => (
                    <li key={item.id || item.slug}>
                      <Link
                        to={item.pages ? coloringBookPath(item.slug) : `/books/${item.slug || item.id}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {displayTitle(item.title)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {!loading && total > 0 && (
          <div className="mt-10 space-y-10">
            {results.books.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <BookOpen className="w-5 h-5 text-primary" /> Books ({bookResults.length})
                </h2>
                <SearchBookFilters
                  books={results.books}
                  state={filterState}
                  onToggle={toggleFilter}
                  onClear={clearFilters}
                />
                {/* Read-along, printable, paperback, Kindle — a story is found
                    whichever format it is sold in. */}
                <div className="flex flex-wrap gap-2 mb-5">
                  <button
                    type="button"
                    onClick={() => selectFormat("")}
                    aria-pressed={!activeFormat}
                    className={`px-3.5 py-2 rounded-full text-sm font-semibold border transition-colors ${
                      activeFormat
                        ? "border-border bg-card text-foreground hover:border-primary/40"
                        : "border-primary bg-primary text-primary-foreground"
                    }`}
                  >
                    All formats ({refinedBooks.length})
                  </button>
                  {formatCounts.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => selectFormat(f.id)}
                      aria-pressed={activeFormat?.id === f.id}
                      className={`px-3.5 py-2 rounded-full text-sm font-semibold border transition-colors ${
                        activeFormat?.id === f.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:border-primary/40"
                      }`}
                    >
                      {f.label} ({f.count})
                    </button>
                  ))}
                </div>
                {bookResults.length === 0 && (
                  <p className="text-sm text-muted-foreground rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center">
                    No books match these filters. Clear one to see more.
                  </p>
                )}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {bookResults.map((b) => (
                    <div key={b.id} className="flex flex-col gap-2">
                      <BookCard book={b} />
                      {/* The two facts a parent searches by, on the result itself:
                          the age band and the reading level. */}
                      {(ageText(b) || levelBadgeText(levelOf(b))) && (
                        <p className="text-xs font-semibold text-muted-foreground">
                          {[ageText(b), levelBadgeText(levelOf(b))].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {/* Only a title with a read-along edition of its own gets
                          the read action, so a result never opens an empty one. */}
                      {hasReadAlong(b) && (
                        <Link
                          to={readAlongPath(b)}
                          className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
                        >
                          Read this story
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
            {coloringPacks.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <Palette className="w-5 h-5 text-primary" /> Coloring packs ({coloringPacks.length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {coloringPacks.map((pack) => (
                    <Link
                      key={pack.slug}
                      to={coloringBookPath(pack.slug)}
                      className="rounded-2xl border border-border bg-card p-4 soft-shadow hover:-translate-y-0.5 transition-transform"
                    >
                      <h3 className="font-bold text-foreground">{pack.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {pack.pages.length} pictures · color on the screen
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {results.safety.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <ShieldCheck className="w-5 h-5 text-primary" /> Safety printables ({results.safety.length})
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {results.safety.map((item) => <SafetyPrintableCard key={item.id} item={item} />)}
                </div>
              </section>
            )}
            {results.apps.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <Smartphone className="w-5 h-5 text-primary" /> Apps ({results.apps.length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {results.apps.map((a) => <AppResultCard key={a.id} app={a} />)}
                </div>
              </section>
            )}
            {results.printables.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <FileText className="w-5 h-5 text-primary" /> Printables ({results.printables.length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {results.printables.map((p) => <PrintableResultCard key={p.id} p={p} />)}
                </div>
              </section>
            )}
            {results.digital.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <Package className="w-5 h-5 text-primary" /> Digital downloads ({results.digital.length})
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {results.digital.map((item) => <DigitalProductCard key={item.id} item={item} />)}
                </div>
              </section>
            )}
          </div>
        )}
        {!loading && hasText(q) && hasMoreBooks && (
          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={loadMoreBooks}
              disabled={loadingMore}
              className="px-6 py-3 rounded-xl bg-card border border-border font-semibold hover:border-primary transition-colors disabled:opacity-60"
            >
              {loadingMore ? "Loading…" : "Load more books"}
            </button>
          </div>
        )}
      </article>
    </PageShell>
  );
}