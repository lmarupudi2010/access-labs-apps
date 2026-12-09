import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Download, FileText, Library } from "lucide-react";
import { base44 } from "@/api/base44Client";
import RecordImage from "@/components/shared/RecordImage";
import FeaturedTitleCard from "@/components/home/FeaturedTitleCard";
import ParentTestimonials from "@/components/reviews/ParentTestimonials";
import { hasText } from "@/lib/homeUtils";
import { ageText } from "@/lib/ageBands";
import { showCount } from "@/lib/catalogCounts";
import { isArchivedDuplicate } from "@/lib/archivedDuplicates";
import { isRestrictedBook } from "@/lib/restrictedBooks";
import { columnForPrintable } from "@/lib/freePrintableColumns";

const BOOK_LIMIT = 6;
const PRINTABLE_LIMIT = 3;
const rows = (page) => (Array.isArray(page) ? page : page?.items || []);

// Sideways on a phone, a grid from the small breakpoint up: six tall cards
// stacked would push everything under this section far below the fold.
const RAIL =
  "w-full max-w-full min-w-0 -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-1 hide-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:px-0";
const RAIL_ITEM = "w-[64%] shrink-0 snap-start sm:w-auto";

function Tile({ to, record, label, title, meta, icon }) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card soft-shadow hover:-translate-y-1 transition-transform duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/5] bg-muted overflow-hidden">
        <RecordImage
          record={record}
          title={title}
          icon={icon}
          className="group-hover:scale-105 transition-transform duration-500"
        />
        {label && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold text-primary backdrop-blur">
            {label}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h4 className="text-sm font-bold leading-snug text-foreground line-clamp-2">{title}</h4>
        {hasText(meta) && <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{meta}</p>}
      </div>
    </Link>
  );
}

// The heading carries the single links that replaced the full catalogues this
// page used to list.
function GroupHeading({ title, links = [] }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-5 gap-y-1">
      <h3 className="text-xl font-extrabold text-foreground md:text-2xl">{title}</h3>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {links.map(({ to, label }) => (
          <Link
            key={label}
            to={to}
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
          >
            {label}
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function FeaturedTrustGallery({ excludeBookIds = [], publishedBookCount = 0 }) {
  const [data, setData] = useState({ books: [], printables: [], loading: true });
  // The quote column only earns its width once there are approved reviews to
  // fill it; until then the titles take the whole row instead of leaving a gap.
  const [hasTestimonials, setHasTestimonials] = useState(false);
  const handleTestimonials = useCallback((count) => setHasTestimonials(count >= 3), []);

  const excludedKey = excludeBookIds.join("|");

  useEffect(() => {
    let cancelled = false;
    const excluded = new Set(excludeBookIds);
    (async () => {
      const safe = (p, fallback) => p.catch(() => fallback);
      const [reviewPage, printablePage, publishedPage] = await Promise.all([
        safe(
          base44.entities.Review.filter(
            { status: "approved", targetType: "Book" },
            { sort: "-created_date", limit: 200 }
          ),
          null
        ),
        safe(base44.entities.Printable.filter({ isPublished: true }, { sort: "-download_count", limit: 12 }), null),
        safe(base44.entities.Book.filter({ isPublished: true }, { sort: "-created_date", limit: 200 }), null),
      ]);
      if (cancelled) return;

      // Average of every approved review a title has, so a single five-star note
      // cannot outrank a title with a long record of happy readers.
      const tally = new Map();
      // The newest note per title that is long enough to read as a testimonial,
      // so each spotlighted book carries a real parent quote of its own.
      const quotes = new Map();
      for (const review of rows(reviewPage)) {
        if (!hasText(review.targetId)) continue;
        // Only a review linked to a real account counts: a seeded row carries no
        // user_id, so it never moves an average and never quotes as a testimonial.
        if (!review.user_id) continue;
        const entry = tally.get(review.targetId) || {
          total: 0,
          count: 0,
          newest: "",
        };
        entry.total += review.rating || 0;
        entry.count += 1;
        const created = String(review.created_date || "");
        if (created > entry.newest) entry.newest = created;
        tally.set(review.targetId, entry);
        const body = typeof review.body === "string" ? review.body.trim() : "";
        if (body.length >= 60 && (review.rating || 0) >= 4 && !quotes.has(review.targetId)) {
          quotes.set(review.targetId, review);
        }
      }
      // Most approved reviews first, then the higher approved average, then the
      // newest. A title with no approved review is never ranked on a rating.
      const ranked = [...tally.entries()]
        .map(([id, entry]) => ({
          id,
          average: entry.total / entry.count,
          count: entry.count,
          newest: entry.newest,
        }))
        .sort(
          (a, b) =>
            b.count - a.count ||
            b.average - a.average ||
            String(b.newest).localeCompare(String(a.newest))
        )
        // A cover already rotating in the hero is never shown again here.
        .filter((entry) => !excluded.has(entry.id));

      let books = [];
      if (ranked.length) {
        const ids = ranked.slice(0, BOOK_LIMIT * 2).map((r) => r.id);
        const bookPage = await safe(
          base44.entities.Book.filter({ id: { $in: ids }, isPublished: true }, { limit: 40 }),
          null
        );
        const byId = new Map(
          rows(bookPage)
            .filter((book) => !isArchivedDuplicate(book) && !isRestrictedBook(book))
            .map((book) => [book.id, book])
        );
        books = ranked
          .map((r) =>
            byId.has(r.id)
              ? { book: byId.get(r.id), average: r.average, count: r.count, quote: quotes.get(r.id) || null }
              : null
          )
          .filter(Boolean);
      }

      // Top up to a full row from the catalogue — never with a title whose cover
      // is already on the page, and never the same book twice.
      if (books.length < BOOK_LIMIT) {
        const taken = new Set(books.map((entry) => entry.book.id));
        for (const book of rows(publishedPage)) {
          if (books.length >= BOOK_LIMIT) break;
          if (
            isArchivedDuplicate(book) ||
            isRestrictedBook(book) ||
            excluded.has(book.id) ||
            taken.has(book.id)
          )
            continue;
          books.push({ book, average: 0, count: 0 });
        }
      }
      books = books.slice(0, BOOK_LIMIT);

      const printables = rows(printablePage)
        .filter((item) => columnForPrintable(item))
        .slice()
        .sort((a, b) => (b.download_count || 0) - (a.download_count || 0))
        .slice(0, PRINTABLE_LIMIT);

      if (!cancelled) setData({ books, printables, loading: false });
    })();
    return () => {
      cancelled = true;
    };
  }, [excludedKey]);

  const { books = [], printables = [], loading } = data;
  if (loading) return null;
  if (!books.length && !printables.length) return null;

  // The ordering is the claim: reviewed titles lead (most approved reviews
  // first), then the newest stories; printables go by their recorded download
  // count. The heading says whichever of those is actually true right now.
  const reviewedBooks = books.filter((entry) => entry.count > 0).length;

  return (
    <section id="top-rated" className="overflow-x-hidden bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad overflow-x-hidden py-12 md:py-20">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-coral">
            <Library className="w-3.5 h-3.5" aria-hidden="true" /> From our shelves
          </p>
          <h2 className="mt-2 text-2xl md:text-4xl font-extrabold text-foreground text-balance">
            {reviewedBooks > 0
              ? "Books families have reviewed, and printables families download most"
              : "Our newest stories, and the printables families download most"}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {reviewedBooks > 0
              ? "Stories with the most approved parent reviews come first, then our newest titles. Printables are ordered by how many times they have been downloaded."
              : "Our newest stories come first. Printables are ordered by how many times they have been downloaded."}
          </p>
        </div>

        <div
          className={`mt-8 grid gap-8 lg:gap-12 ${
            hasTestimonials ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""
          }`}
        >
          <div className="min-w-0 max-w-full space-y-8">
            {books.length > 0 && (
              <div className="min-w-0 max-w-full">
                <GroupHeading
                  title={reviewedBooks > 0 ? "Books families reviewed" : "Newest stories"}
                  links={[
                    {
                      // The number is the shared stories count, so the link
                      // opens the very shelf that number counts.
                      to: "/books?format=fiction",
                      // The shared stories count, formatted by the one module.
                      label: (() => {
                        const count = showCount(publishedBookCount);
                        return count ? `All ${count} stories` : "All stories";
                      })(),
                    },
                    { to: "/books?format=paperback", label: "Shop paperbacks" },
                  ]}
                />
                <div className={RAIL}>
                  {books.map(({ book, average, count, quote }) => (
                    <div key={book.id} className={RAIL_ITEM}>
                      <FeaturedTitleCard
                        to={`/books/${book.slug || book.id}`}
                        record={book}
                        title={book.title}
                        meta={ageText(book)}
                        author={book.author}
                        average={average}
                        count={count}
                        quote={quote}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {printables.length > 0 && (
              <div className="min-w-0 max-w-full">
                <GroupHeading
                  title="Most downloaded printables"
                  links={[
                    { to: "/free-unpaid-printables?skill=Colouring", label: "Coloring books" },
                    { to: "/free-unpaid-printables", label: "All printables" },
                  ]}
                />
                <div className={RAIL}>
                  {printables.map((printable) => (
                    <div key={printable.id} className={RAIL_ITEM}>
                      <Tile
                        to={`/catalog/printables/${printable.id}`}
                        record={printable}
                        label={
                          printable.download_count >= 50 ? (
                            <>
                              <Download className="w-3 h-3" aria-hidden="true" />
                              {printable.download_count}{" "}
                              {Number(printable.download_count) === 1 ? "download" : "downloads"}
                            </>
                          ) : (
                            printable.category || null
                          )
                        }
                        title={printable.title}
                        meta={[printable.category, ageText(printable)].filter(hasText).join(" · ")}
                        icon={FileText}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* One instance: it loads its reviews, tells the grid how many it found,
              and stays out of sight until there are enough to fill the column. */}
          <div className={hasTestimonials ? "lg:sticky lg:top-24" : "hidden"}>
            <ParentTestimonials variant="column" limit={3} onLoaded={handleTestimonials} />
          </div>
        </div>
      </div>
    </section>
  );
}