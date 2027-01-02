import React, { useEffect, useMemo, useState } from "react";
import { applySeo } from "@/lib/seo";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Link2, Search, SlidersHorizontal, X, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import useLibraryIndex from "@/hooks/useLibraryIndex";
import useLibraryPage from "@/hooks/useLibraryPage";
import LoadError from "@/components/shared/LoadError";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import JustRightRow from "@/components/books/JustRightRow";
import LibraryFilterPanel from "@/components/books/LibraryFilterPanel";
import ReadingLevelFilter from "@/components/books/ReadingLevelFilter";
import ChildAgeFilter from "@/components/books/ChildAgeFilter";
import AgeThemeSelect from "@/components/books/AgeThemeSelect";
import ColoringBooksButton from "@/components/shared/ColoringBooksButton";
import BrowseShortcuts from "@/components/books/BrowseShortcuts";
import GenreTabs from "@/components/books/GenreTabs";
import NonFictionStrip from "@/components/books/NonFictionStrip";
import JustAddedShelf from "@/components/books/JustAddedShelf";
import { useToast } from "@/components/ui/use-toast";
import { BOOK_SORTS, CATEGORY_ORDER, ageBand, ageBandsFor, ageThemeById, bookFitsAge, bookInTab, filterBooks, sortBooks } from "@/lib/bookFilters";
import { viewedIds } from "@/lib/recommendations";
import { readLocalProgress } from "@/lib/localProgress";
import { freeHalfStoriesByBand } from "@/lib/freeHalfStories";
import FreeHalfStories from "@/components/books/FreeHalfStories";
import NewCategoryBar from "@/components/books/NewCategoryBar";
import NewCatalogResults from "@/components/books/NewCatalogResults";
import { bookInNewKind, isBookNewKind, isCatalogNewKind } from "@/lib/newKinds";
import { addedWithinLastWeek } from "@/lib/newBooks";
import { rankBookMatches } from "@/lib/searchRank";
import { LEVEL_BANDS, bandOfLevel, levelOf } from "@/lib/readingLevels";
import { STAGE_BANDS, stageCounts } from "@/lib/levelBands";
import { BOOK_COUNT_NOTE } from "@/components/shared/BookCountNote";
import { isColoringBook } from "@/lib/coloringBooks";
import { bookMatchesCategory } from "@/lib/bookType";
import { bookInLanguage, languageCountsOf } from "@/lib/languages";
import { OCCASIONS, booksForOccasion } from "@/lib/occasions";
import { withoutTeluguAdultHealth } from "@/lib/adultHealthGuide";
import useTeacherAccess from "@/hooks/useTeacherAccess";

// Every filter key in the URL and the state bucket it fills.
const BUCKETS = {
  age: "ages",
  theme: "themes",
  skill: "skills",
  format: "formats",
  length: "lengths",
  series: "series",
  level: "levels",
  stage: "stages",
  category: "categories",
  genre: "genres",
  price: "prices",
  standard: "standards",
  language: "languages",
};
const FILTER_KEYS = Object.keys(BUCKETS);

// The combined shelf lives in the address, beside the two older links.
// shelf=both shows stories and non-fiction together. format=fiction and
// category=Non-Fiction still open just one of those sets.
const READING_SHELF = "both";

function withoutReadingMarkers(params) {
  const draft = new URLSearchParams(params);
  const formats = draft.getAll("format").filter((value) => value !== "fiction");
  const categories = draft.getAll("category").filter((value) => value !== "Non-Fiction");
  draft.delete("format");
  draft.delete("category");
  draft.delete("shelf");
  formats.forEach((value) => draft.append("format", value));
  categories.forEach((value) => draft.append("category", value));
  return draft;
}

function readingSelection(params) {
  const fiction = params.getAll("format").includes("fiction");
  const nonFiction = params.getAll("category").includes("Non-Fiction");
  const both = params.get("shelf") === READING_SHELF;
  if (fiction && !nonFiction) return { open: true, focus: "fiction" };
  if (nonFiction && !fiction) return { open: true, focus: "non-fiction" };
  if (both || (fiction && nonFiction)) return { open: true, focus: "all" };
  return { open: false, focus: "all" };
}

// The page title is the shelf the visitor opened, not a generic library name.
function libraryHeading({ historyView, freeHalfView, newView, selection, params }) {
  if (historyView) return "History";
  if (freeHalfView) return "Free half stories";
  if (newView) return "New";
  if (selection.open && selection.focus === "fiction") return "Stories";
  if (selection.open && selection.focus === "non-fiction") return "Non-Fiction";
  const categories = params.getAll("category");
  if (categories.length === 1 && categories[0] === "Fiction") return "Fiction";
  if (categories.length === 1 && categories[0] === "Picture Book") return "Picture Books";
  if (categories.length === 1 && categories[0] === "Chapter Book") return "Chapter Books";
  if (categories.length === 1 && categories[0] === "Non-Fiction") return "Non-Fiction";
  if (categories.length === 1 && categories[0] === "Storybook") return "Storybooks";
  const age = params.get("age");
  if (age) return age === "13+" ? "Teens" : `Ages ${age}`;
  return "The Library";
}

// The public book library: every published title, searchable as you type and
// filterable by age, category, price, theme, reading length and series, with a
// sort control for the grid. Active filters live in the URL so a filtered view
// can be shared as a link.
export default function BooksLibrary() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [params, setParams] = useSearchParams();
  const { books, archivedIds, seriesNames, loading, error: indexError, retry: retryIndex } = useLibraryIndex();
  const { counts: catalogCounts, loading: catalogLoading, error: countsError, retry: retryCounts } = useCatalogCounts();

  // The library's own line quotes the range the shelf really holds, read from the
  // live catalogue. The top band is open-ended, so 13-and-up titles are never
  // described away.
  const ageLine = useMemo(() => {
    const min = catalogCounts?.ageMin;
    const max = catalogCounts?.ageMax;
    if (typeof min !== "number" || typeof max !== "number") return "";
    return `for ages ${min} to ${max >= 13 ? "13+" : max}`;
  }, [catalogCounts?.ageMin, catalogCounts?.ageMax]);

  // The count in the description is the shelf's own total, so a search result
  // never advertises a number the library no longer holds.
  const bookCount = catalogCounts?.books;

  useEffect(() => {
    applySeo({
      title: "Children's book library & read-along stories",
      description: `Browse ${bookCount ? `${bookCount} ` : ""}original picture books and chapter books by theme, age, reading level and price, with read-along narration${ageLine ? ` ${ageLine}` : ""}.`,
      path: "/books",
    });
  }, [ageLine, bookCount]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  // The address owns the order, so New (/books?sort=newest) reorders the grid
  // even when the library is already open. An unknown value stays newest.
  const wantedSort = params.get("sort");
  const sort = BOOK_SORTS.some((option) => option.id === wantedSort) ? wantedSort : "newest";
  const onSort = (value) => {
    const next = new URLSearchParams(params);
    const chosen = BOOK_SORTS.some((option) => option.id === value) ? value : "newest";
    next.set("sort", chosen);
    // The category buttons belong to the new-items library. Another sort
    // leaves that library, so the category choice does not follow.
    if (chosen !== "newest") next.delete("newKind");
    setParams(next, { replace: true });
  };
  // New opens /books?sort=newest. The category buttons live on that page.
  const newView = wantedSort === "newest";
  const newKind = newView ? params.get("newKind") || "" : "";
  const bookNewKind = isBookNewKind(newKind) ? newKind : "";
  const catalogNewKind = isCatalogNewKind(newKind) ? newKind : "";
  const selectNewKind = (id) => {
    const next = new URLSearchParams(params);
    next.set("sort", "newest");
    if (next.get("newKind") === id) next.delete("newKind");
    else next.set("newKind", id);
    setParams(next, { replace: true });
  };
  const { toast } = useToast();

  const state = {
    ages: params.getAll("age").map((value) => ageBand(value)?.id || value),
    themes: params.getAll("theme"),
    skills: params.getAll("skill"),
    formats: params.getAll("format"),
    lengths: params.getAll("length"),
    series: params.getAll("series"),
    levels: params.getAll("level"),
    stages: params.getAll("stage"),
    categories: params.getAll("category"),
    genres: params.getAll("genre"),
    prices: params.getAll("price"),
    standards: params.getAll("standard"),
    languages: params.getAll("language"),
    query: params.get("q") || "",
    occasion: params.get("occasion") || "",
    childAge: params.get("childAge") || "",
    ageTheme: params.get("ageTheme") || "",
    storyAge: params.get("storyAge") || "",
    nfAge: params.get("nfAge") || "",
    topic: params.get("topic") || "",
  };

  // Read → Start here → Free half stories. That address is only ?price=free.
  // Any other filter keeps the ordinary library grid.
  const freeHalfView =
    state.prices.length === 1 &&
    state.prices[0] === "free" &&
    !state.query &&
    !state.occasion &&
    !state.childAge &&
    !state.ageTheme &&
    !state.storyAge &&
    !state.nfAge &&
    !state.topic &&
    params.get("shelf") !== READING_SHELF &&
    FILTER_KEYS.every((key) => key === "price" || state[BUCKETS[key]].length === 0);
  const freeHalfGroups = useMemo(
    () => (freeHalfView ? freeHalfStoriesByBand(books) : []),
    [freeHalfView, books]
  );

  useEffect(() => {
    if (!freeHalfView) {
      const heading = libraryHeading({
        historyView: false,
        freeHalfView: false,
        newView: params.get("sort") === "newest",
        selection: readingSelection(params),
        params,
      });
      applySeo({
        title: heading === "The Library" ? "Children's book library & read-along stories" : heading,
        description: `Browse ${bookCount ? `${bookCount} ` : ""}original picture books and chapter books by theme, age, reading level and price, with read-along narration${ageLine ? ` ${ageLine}` : ""}.`,
        path: "/books",
      });
      return;
    }
    applySeo({
      title: "Free half stories",
      description:
        "Three stories for each age, a different set every week. The first half is free to read. Sign in to continue.",
      path: "/books?price=free",
    });
  }, [freeHalfView, ageLine, bookCount, params]);

  // One shelf, not two tabs. Opening it shows stories and non-fiction together.
  // The switch inside keeps each set on its old address, so a shared link still
  // lands on the same books. Collections stay on their own filter.
  const selection = readingSelection(params);
  const tab = !selection.open ? "" : selection.focus === "all" ? "both" : selection.focus;

  const setReadingOpen = (open) => {
    const draft = withoutReadingMarkers(params);
    if (open) draft.set("shelf", READING_SHELF);
    setParams(draft, { replace: true });
  };

  const setReadingFocus = (focus) => {
    const draft = withoutReadingMarkers(params);
    if (focus === "fiction") draft.append("format", "fiction");
    else if (focus === "non-fiction") draft.append("category", "Non-Fiction");
    else draft.set("shelf", READING_SHELF);
    setParams(draft, { replace: true });
  };

  // The tab totals come from the one shared count source — the same figures the
  // home page chips quote — so a chip and the tab it opens can never disagree.
  // Until that arrives, the catalogue index gives the same answer locally.
  const tabCounts = useMemo(
    () => ({
      fiction: catalogCounts?.fiction ?? books.filter((book) => bookInTab(book, "fiction")).length,
      nonFiction: catalogCounts?.nonFiction ?? books.filter((book) => bookInTab(book, "non-fiction")).length,
      ready: !loading,
    }),
    [books, loading, catalogCounts?.fiction, catalogCounts?.nonFiction]
  );

  // How many published titles can be read in each language: a book counts in its
  // own language and in every edition it carries (Spanish edition, Hindi pilot),
  // so a language with readable titles is never labelled "coming soon".
  const languageTotals = useMemo(() => languageCountsOf(books, bookInLanguage), [books]);

  // The age bands and price options come from the catalogue itself: a band is
  // offered only while at least five books sit in it, and a price only while a
  // book is really sold at it. A filter can therefore never lead to an empty
  // grid, and no price in the catalogue is left out.
  const ageBands = useMemo(() => ageBandsFor(books), [books]);
  const priceFilters = catalogCounts?.priceOptions || [];

  // The exact ages the shelf can answer, each with how many books really cover
  // that year, so a parent can pick the child's own age and no option leads to an
  // empty grid.
  const ageFitOptions = useMemo(() => {
    const options = [];
    for (let age = 0; age <= 13; age += 1) {
      const count = books.filter((book) => bookFitsAge(book, age)).length;
      if (count > 0) options.push({ age, count });
    }
    return options;
  }, [books]);

  // The reading-level bands the shelf really holds, with their live counts, so
  // the quick control and the sidebar offer exactly the same choices and neither
  // can lead to an empty grid. A coloring book carries no level and is not
  // counted, matching how the filter itself matches a book.
  const levelBands = useMemo(() => {
    const counts = {};
    books.forEach((book) => {
      if (isColoringBook(book)) return;
      const band = bandOfLevel(levelOf(book));
      if (band) counts[band.id] = (counts[band.id] || 0) + 1;
    });
    return LEVEL_BANDS.filter((band) => counts[band.id] > 0).map((band) => ({
      ...band,
      count: counts[band.id],
    }));
  }, [books]);

  // The Easy / Growing / Confident stages the shelf really holds. Each is worked
  // out from the book's own age band, so an option never leads to an empty grid.
  const stageBands = useMemo(() => {
    const counts = stageCounts(books);
    return STAGE_BANDS.filter((band) => counts[band.id] > 0);
  }, [books]);

  // A book names its series either by a Series record (its id, slug or name) or
  // by the series' own name written on the record, so both are turned into the
  // one key the filter offers.
  const booksWithSeries = useMemo(() => {
    const known = {};
    seriesNames.forEach((s) => {
      const key = String(s.slug || s.name || "").trim();
      if (!key) return;
      [s.id, s.slug, s.name]
        .filter(Boolean)
        .forEach((raw) => {
          known[String(raw)] = { key, label: s.name || key };
        });
    });
    const listed = (state.ages || []).includes("13+") ? books : withoutTeluguAdultHealth(books);
    return listed.map((book) => {
      const raw = String(book.series || "").trim();
      const match = known[raw];
      return {
        ...book,
        seriesName: match ? match.label : raw,
        seriesKey: match ? match.key : raw,
      };
    });
  }, [books, seriesNames, state.ages]);

  // Every series that has a published book — the Series records that hold books
  // and the series a book names directly (Little Leaders, Maybe Box, Ninepin
  // Lane …), so no series is missing from the filter.
  const seriesOptions = catalogCounts?.seriesOptions || [];

  // Picture books, chapter books and novels are separate choices. A novel is
  // category Fiction (or bookType Novel), so it is not offered as a storybook.
  const categoryOptions = useMemo(() => {
    const filing = ["Picture Book", "Chapter Book"].filter((label) =>
      books.some((book) => bookMatchesCategory(book, label))
    );
    const types = CATEGORY_ORDER.filter((type) => books.some((book) => bookMatchesCategory(book, type)));
    return [...filing, ...types];
  }, [books]);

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

  // History lists books opened on this device. The Non-Fiction category on
  // that menu link does not hide a story the visitor has already opened.
  const historyView = state.topic === "history";
  const openedIds = useMemo(() => {
    const ids = viewedIds("Book");
    readLocalProgress().forEach((row) => {
      if (row.book_id) ids.add(row.book_id);
    });
    return ids;
  }, [params.toString()]);

  const filtered = useMemo(
    () => {
      const base = standardScoped.filter((book) => bookInTab(book, tab));
      if (historyView) {
        const pool = standardScoped.filter((book) => openedIds.has(book.id));
        const rest = {
          ...state,
          topic: "",
          categories: state.categories.filter((choice) => choice !== "Non-Fiction"),
        };
        return booksForOccasion(sortBooks(filterBooks(pool, rest), sort), state.occasion);
      }
      // "All" is the union of the two sets. Leaving both markers in the filter
      // would require a book to be a story and non-fiction at once.
      const narrowed =
        selection.focus === "all"
          ? {
              ...state,
              formats: state.formats.filter((id) => id !== "fiction"),
              categories: state.categories.filter((choice) => choice !== "Non-Fiction"),
            }
          : state;
      const matched = booksForOccasion(sortBooks(filterBooks(base, narrowed), sort), state.occasion);
      // The New page is the last seven days, not the whole catalogue sorted by date.
      const recent = newView ? matched.filter((book) => addedWithinLastWeek(book)) : matched;
      const ranked = state.query.trim() ? rankBookMatches(recent, state.query) : recent;
      // Stories, coloring books and activity books are separate. A coloring
      // book never appears under Activity books, and the reverse is true too.
      return bookNewKind ? ranked.filter((book) => bookInNewKind(book, bookNewKind)) : ranked;
    },
    [standardScoped, sort, tab, params.toString(), historyView, openedIds, bookNewKind, newView, state.query]
  );

  const justAdded = useMemo(
    () =>
      [...filtered]
        .sort((a, b) => String(b.created_date || "").localeCompare(String(a.created_date || "")))
        .slice(0, 12),
    [filtered]
  );

  const hasActive =
    selection.open ||
    FILTER_KEYS.some((k) => state[BUCKETS[k]].length > 0) ||
    state.query.trim() !== "" ||
    state.occasion !== "" ||
    state.childAge !== "" ||
    state.ageTheme !== "" ||
    state.storyAge !== "" ||
    state.nfAge !== "" ||
    state.topic !== "" ||
    bookNewKind !== "";

  const page = useLibraryPage({
    ids: filtered.map((book) => book.id), sort, active: hasActive,
    enabled: !loading && !indexError, booksTotal: catalogCounts?.books,
    excludeIds: archivedIds,
  });
  const gridLoading = loading || catalogLoading || page.loading;
  const loadFailed = Boolean(indexError || countsError || page.error);

  const writeParams = (key, values) => {
    const next = new URLSearchParams(params);
    next.delete(key);
    values.forEach((v) => next.append(key, v));
    setParams(next, { replace: true });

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

  };

  const clearAll = () => {
    const next = new URLSearchParams(params);
    FILTER_KEYS.forEach((k) => next.delete(k));
    next.delete("q");
    next.delete("occasion");
    next.delete("childAge");
    next.delete("ageTheme");
    next.delete("storyAge");
    next.delete("nfAge");
    next.delete("topic");
    next.delete("shelf");
    next.delete("newKind");
    setParams(next, { replace: true });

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

  const shown = page.books;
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
      categories={categoryOptions}
      levelBands={levelBands}
      stageBands={stageBands}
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

        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">
          {libraryHeading({ historyView, freeHalfView, newView, selection, params })}
        </h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          {historyView
            ? "Books you have opened on this device."
            : freeHalfView
              ? "Three stories for each age. The set changes every week, and the first half of each story is free. Sign in to read the rest."
              : newView
                ? "Books added in the last 7 days. Choose a category to see only the new items of that kind."
                : libraryHeading({ historyView, freeHalfView, newView, selection, params }) === "Stories"
                ? "Every published children's story."
                : "Picture books, chapter books and the rest of the library. A Read for Me edition, vocabulary, thinking questions and a note for parents are on the titles that have them."}
        </p>
        {newView && !freeHalfView && !historyView && (
          <NewCategoryBar selected={newKind} onSelect={selectNewKind} />
        )}
        {!freeHalfView && !catalogNewKind && !(historyView && !page.total) && (
        <p className="mt-1 text-sm text-muted-foreground">
          {gridLoading
             ? "Loading…"
            : loadFailed
              ? "This didn't load. Try again."
              : (() => {
                  const heading = libraryHeading({ historyView, freeHalfView, newView, selection, params });
                  const total =
                    heading === "Stories" && !hasActive && catalogCounts?.stories != null
                      ? catalogCounts.stories
                      : page.total;
                  return `${total} ${total === 1 ? "book" : "books"}${hasActive ? "" : ` — ${BOOK_COUNT_NOTE}`}`;
                })()}
        </p>
        )}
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

        {/* The newest titles, above the filters, so a returning visitor sees what
            has just been added before the grid. */}
        {!freeHalfView && !catalogNewKind && <JustAddedShelf className="mt-8" contained={false} books={justAdded} />}

        {/* Stories and non-fiction share one shelf. The switch inside it keeps
            each set reachable, with the count of books behind each choice. */}
        {!freeHalfView && !catalogNewKind && !bookNewKind && (
          <div className="mt-6">
            <GenreTabs
              open={selection.open}
              focus={selection.focus}
              counts={tabCounts}
              onOpenChange={setReadingOpen}
              onFocus={setReadingFocus}
            />
          </div>
        )}

        {catalogNewKind ? (
          <NewCatalogResults kind={catalogNewKind} />
        ) : (
        <div className="mt-8 grid lg:grid-cols-[260px_1fr] gap-8">
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 soft-shadow">{panel}</div>
          </aside>

          <div>
            {selection.open && selection.focus !== "fiction" && <NonFictionStrip books={books} />}

            <JustRightRow books={books} />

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
              <div className="flex flex-wrap items-center gap-2">
                {/* The child's own age, one tap away from the grid. */}
                <div className="flex flex-col gap-2">
                  <ChildAgeFilter
                    value={state.childAge}
                    ages={ageFitOptions}
                    onChange={(value) => {
                      const next = new URLSearchParams(params);
                      next.delete("childAge");
                      if (value) next.set("childAge", value);
                      const current = ageThemeById(state.ageTheme);
                      const year = Number(value);
                      if (current && value && (year < current.min || year > current.max)) {
                        next.delete("ageTheme");
                      }
                      setParams(next, { replace: true });
                    }}
                  />
                  <AgeThemeSelect
                    value={state.ageTheme}
                    childAge={state.childAge}
                    ageBandId={(state.ages || [])[0] || ""}
                    onChange={(id) => {
                      const next = new URLSearchParams(params);
                      if (id) next.set("ageTheme", id);
                      else next.delete("ageTheme");
                      setParams(next, { replace: true });
                    }}
                  />
                </div>
                {/* Reading level, one tap away from the grid. */}
                <ReadingLevelFilter
                  value={(state.levels || [])[0] || ""}
                  bands={levelBands}
                  onChange={(value) => onSet("level", value)}
                />
                <label htmlFor="library-sort" className="text-sm text-muted-foreground hidden sm:block">
                  Sort by
                </label>
                <select
                  id="library-sort"
                  value={sort}
                  onChange={(e) => onSort(e.target.value)}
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

            {freeHalfView ? (
              gridLoading ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-80 rounded-2xl bg-muted animate-pulse" />
                  ))}
                </div>
              ) : (
                <FreeHalfStories groups={freeHalfGroups} />
              )
            ) : gridLoading ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-80 rounded-2xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : loadFailed ? (
              <LoadError noun="library" onRetry={() => { retryIndex(); retryCounts(); page.retry(); }} />
            ) : shown.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
                <BookOpen className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
                {/* "No results" only when a filter is really switched on. */}
                <p className="text-muted-foreground mb-4">
                  {historyView
                    ? "Open a book and it will appear here."
                    : hasActive
                      ? "No books match these filters yet."
                      : "No books are listed in the library yet."}
                </p>
                {hasActive && (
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
                {page.hasMore && (
                  <div className="mt-10 text-center">
                    <button
                      onClick={() => page.loadMore()}
                      disabled={page.loadingMore}
                      className="px-6 py-3 rounded-xl bg-card border border-border font-semibold hover:border-primary transition-colors disabled:opacity-60"
                    >
                      {page.loadingMore ? "Loading…" : "Load more books"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        )}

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
                {gridLoading ? "Loading…" : `Show ${page.total ?? 0} ${page.total === 1 ? "book" : "books"}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}