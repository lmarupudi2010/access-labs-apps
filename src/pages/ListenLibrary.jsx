import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ListenBookCard from "@/components/listen/ListenBookCard";
import ListenQueuePanel from "@/components/listen/ListenQueuePanel";
import { AGE_BANDS, bandForLowestAge } from "@/lib/ageBands";
import { isStoryType } from "@/lib/bookType";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import {
  addToQueue,
  clearQueue,
  moveInQueue,
  readQueue,
  removeFromQueue,
} from "@/lib/listenQueue";

// Card fields only: the shelf never needs a book's story text.
const FIELDS = [
  "id", "title", "slug", "author", "bookType", "category", "ageRange", "age_min",
  "age_max", "pageCount", "reading_time_minutes", "readAlongUrl", "coverImageUrl",
  "themes", "description", "isPublished",
];

// How long a listen runs, in pages — the one figure every story carries.
const LENGTH_BANDS = [
  { id: "short", label: "Short · up to 40 pages", match: (pages) => pages > 0 && pages <= 40 },
  { id: "medium", label: "Medium · 41 to 100 pages", match: (pages) => pages > 40 && pages <= 100 },
  { id: "long", label: "Long · over 100 pages", match: (pages) => pages > 100 },
  { id: "unlisted", label: "Length not listed", match: (pages) => !(pages > 0) },
];

// How many books one section shows before "Show all".
const PER_GROUP = 12;

// Every published story, past the 200-row cap the old calls stopped at. Every
// story opens in the read-along reader with narration, so this is the listening
// shelf: picture books, chapter books, novels and collections.
async function loadStories() {
  const books = [];
  let cursor;
  do {
    const page = await base44.entities.Book.filter(
      { isPublished: true },
      { fields: FIELDS, sort: "id", limit: 200, ...(cursor ? { cursor } : {}) }
    );
    const items = page?.items || [];
    books.push(...items);
    cursor = page?.has_more ? page.next_cursor : null;
    if (!items.length) break;
  } while (cursor);
  return withoutArchivedDuplicates(books).filter((book) => isStoryType(book));
}

// Titles read in alphabetical order inside each section, so the shelf is the
// same every visit and a book is easy to find again.
function byTitle(a, b) {
  return String(a.title || "").localeCompare(String(b.title || ""));
}

// One section per group, in the group list's own order, and only where books
// really sit — a heading never stands over an empty shelf.
function groupBooks(books, groups, groupOf) {
  return groups
    .map((group) => ({
      id: group.id,
      label: group.label,
      books: books.filter((book) => groupOf(book) === group.id).sort(byTitle),
    }))
    .filter((group) => group.books.length > 0);
}

export default function ListenLibrary() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState("age");
  const [expanded, setExpanded] = useState([]);
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    setQueue(readQueue());
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadStories()
      .then((rows) => {
        if (cancelled) return;
        setBooks(rows);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setBooks([]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ageGroups = useMemo(
    () =>
      groupBooks(
        books,
        AGE_BANDS.map((band) => ({ id: band.id, label: band.label })),
        (book) => bandForLowestAge(book)
      ),
    [books]
  );

  const lengthGroups = useMemo(() => {
    const pagesOf = (book) => Number(book.pageCount) || 0;
    return groupBooks(
      books,
      LENGTH_BANDS.map((band) => ({ id: band.id, label: band.label })),
      (book) => LENGTH_BANDS.find((band) => band.match(pagesOf(book)))?.id
    );
  }, [books]);

  const groups = groupBy === "age" ? ageGroups : lengthGroups;
  const queuedIds = new Set(queue.map((item) => item.id));

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Listen — narrated books, page after page",
        description:
          "Every narrated story in one place. Listen straight through, scrub to any page, set a sleep timer, and line up what plays next.",
        path: "/listen",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">Listen</span>
        </nav>

        <div className="flex items-center gap-3">
          <Headphones className="h-8 w-8 text-accent" strokeWidth={2} />
          <h1 className="text-4xl font-extrabold text-foreground md:text-5xl">Listen</h1>
        </div>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every narrated book, played straight through — one page into the next. Scrub to any
          page, set a sleep timer, and line up the book that plays next.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Group the shelf">
              {[
                { id: "age", label: "By age" },
                { id: "length", label: "By length" },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setGroupBy(option.id)}
                  aria-pressed={groupBy === option.id}
                  className={`min-h-[40px] rounded-full px-4 text-sm font-bold transition-colors ${
                    groupBy === option.id
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-foreground hover:border-primary/40"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((key) => (
                  <div key={key} className="aspect-[2/3] animate-pulse rounded-2xl bg-muted" />
                ))}
              </div>
            ) : groups.length === 0 ? (
              <p className="mt-8 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-muted-foreground">
                No narrated books are on the shelf just now.
              </p>
            ) : (
              groups.map((group) => {
                const open = expanded.includes(group.id);
                const shown = open ? group.books : group.books.slice(0, PER_GROUP);
                return (
                  <section key={group.id} className="mt-10" aria-labelledby={`listen-${group.id}`}>
                    <h2
                      id={`listen-${group.id}`}
                      className="font-display text-2xl font-extrabold text-foreground"
                    >
                      {group.label}
                    </h2>
                    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                      {shown.map((book) => (
                        <ListenBookCard
                          key={book.id}
                          book={book}
                          queued={queuedIds.has(book.id)}
                          onAdd={(picked) => setQueue(addToQueue(picked))}
                        />
                      ))}
                    </div>
                    {group.books.length > shown.length && (
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => [...prev, group.id])}
                        className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:border-primary/40"
                      >
                        Show all {group.books.length} in {group.label}
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </section>
                );
              })
            )}
          </div>

          <div className="lg:sticky lg:top-24">
            <ListenQueuePanel
              items={queue}
              onMove={(id, direction) => setQueue(moveInQueue(id, direction))}
              onRemove={(id) => setQueue(removeFromQueue(id))}
              onClear={() => setQueue(clearQueue())}
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}