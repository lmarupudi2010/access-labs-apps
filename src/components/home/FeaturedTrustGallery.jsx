import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Download, FileText, Star } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import ParentTestimonials from "@/components/reviews/ParentTestimonials";
import { hasText } from "@/lib/homeUtils";

const LIMIT = 3;
const rows = (page) => (Array.isArray(page) ? page : page?.items || []);

function Tile({ to, image, contain, label, title, meta, icon }) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card soft-shadow hover:-translate-y-1 transition-transform duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/5] bg-muted overflow-hidden">
        {hasText(image) ? (
          contain ? (
            <BookCover src={image} alt={`Cover of ${title}`} zoom />
          ) : (
            <Image
              src={image}
              alt={`${title} preview`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
              loading="lazy"
              decoding="async"
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            {icon}
          </div>
        )}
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

function GroupHeading({ title, to, linkLabel }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <h3 className="text-xl md:text-2xl font-extrabold text-foreground">{title}</h3>
      <Link
        to={to}
        className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
      >
        {linkLabel}
        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  );
}

export default function FeaturedTrustGallery() {
  const [data, setData] = useState({ books: [], printables: [], loading: true });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const safe = (p, fallback) => p.catch(() => fallback);
      const [reviewPage, printablePage, featuredPage] = await Promise.all([
        safe(
          base44.entities.Review.filter(
            { status: "approved", targetType: "Book" },
            { sort: "-created_date", limit: 200 }
          ),
          null
        ),
        safe(base44.entities.Printable.filter({ isPublished: true }, "-download_count", 8), null),
        safe(base44.entities.Book.filter({ isPublished: true, featured: true }, "sortOrder", 6), null),
      ]);
      if (cancelled) return;

      // Average of every approved review a title has, so a single five-star note
      // cannot outrank a title with a long record of happy readers.
      const tally = new Map();
      for (const review of rows(reviewPage)) {
        if (!hasText(review.targetId)) continue;
        const entry = tally.get(review.targetId) || { total: 0, count: 0 };
        entry.total += review.rating || 0;
        entry.count += 1;
        tally.set(review.targetId, entry);
      }
      const ranked = [...tally.entries()]
        .map(([id, entry]) => ({ id, average: entry.total / entry.count, count: entry.count }))
        .sort((a, b) => b.average - a.average || b.count - a.count)
        .slice(0, LIMIT);

      let books = [];
      if (ranked.length) {
        const bookPage = await safe(
          base44.entities.Book.filter(
            { id: { $in: ranked.map((r) => r.id) }, isPublished: true },
            { limit: 20 }
          ),
          null
        );
        const byId = new Map(rows(bookPage).map((book) => [book.id, book]));
        books = ranked
          .map((r) => (byId.has(r.id) ? { book: byId.get(r.id), average: r.average, count: r.count } : null))
          .filter(Boolean);
      }
      if (!books.length) {
        books = rows(featuredPage).slice(0, LIMIT).map((book) => ({ book, average: 0, count: 0 }));
      }

      const printables = rows(printablePage)
        .slice()
        .sort((a, b) => (b.download_count || 0) - (a.download_count || 0))
        .slice(0, LIMIT);

      if (!cancelled) setData({ books, printables, loading: false });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { books, printables, loading } = data;
  if (loading) return null;
  if (!books.length && !printables.length) return null;

  return (
    <section id="reviews" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-16 md:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Loved by families</p>
          <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
            Top-rated books &amp; most-loved printables
          </h2>
          <p className="mt-2 text-muted-foreground">
            The stories and sheets families come back to — with real notes from parents beside them.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
          <div className="space-y-10">
            {books.length > 0 && (
              <div>
                <GroupHeading title="Top-rated books" to="/Catalog/Books" linkLabel="All books" />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-6">
                  {books.map(({ book, average, count }) => (
                    <Tile
                      key={book.id}
                      to={`/Catalog/Books/${book.id}`}
                      image={book.coverImageUrl}
                      contain
                      label={
                        average > 0 ? (
                          <>
                            <Star className="w-3 h-3 fill-current" />
                            {average.toFixed(1)}
                            {count > 1 && <span className="font-semibold text-muted-foreground">({count})</span>}
                          </>
                        ) : null
                      }
                      title={book.title}
                      meta={[book.ageRange, book.author].filter(hasText).join(" · ")}
                      icon={<BookOpen className="w-10 h-10" strokeWidth={1.5} />}
                    />
                  ))}
                </div>
              </div>
            )}

            {printables.length > 0 && (
              <div>
                <GroupHeading
                  title="Most popular printables"
                  to="/Catalog/Printables"
                  linkLabel="All printables"
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-6">
                  {printables.map((printable) => (
                    <Tile
                      key={printable.id}
                      to={`/Catalog/Printables/${printable.id}`}
                      image={printable.imageUrl}
                      label={
                        printable.download_count > 0 ? (
                          <>
                            <Download className="w-3 h-3" />
                            {printable.download_count}
                          </>
                        ) : (
                          printable.category || null
                        )
                      }
                      title={printable.title}
                      meta={[printable.category, printable.ageRange && `Ages ${printable.ageRange}`]
                        .filter(hasText)
                        .join(" · ")}
                      icon={<FileText className="w-10 h-10" strokeWidth={1.5} />}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="lg:sticky lg:top-24">
            <ParentTestimonials variant="column" limit={3} />
          </aside>
        </div>
      </div>
    </section>
  );
}