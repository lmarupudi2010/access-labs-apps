import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCover from "@/components/shared/BookCover";

// The printed copy of Train Your Brain carries a QR code that opens this site, so
// the home page gives that visitor one clear door to the book. Driven by the
// record itself: with no such book published, the band renders nothing.
const SLUG = "train-your-brain";

export default function TrainYourBrainBand() {
  const [book, setBook] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book.filter({ slug: SLUG, isPublished: true }, null, 1)
      .then((rows) => {
        if (!cancelled) setBook((rows || [])[0] || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!book) return null;

  return (
    <section className="bg-background">
      <div className="container-pad mx-auto max-w-pad py-6 md:py-8">
        <Link
          to={`/books/${book.slug || book.id}`}
          className="group flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 soft-shadow transition-colors hover:border-primary/40 sm:flex-row sm:items-center sm:p-6"
        >
          <div className="w-24 shrink-0 overflow-hidden rounded-xl bg-muted aspect-[3/4] sm:w-28">
            <BookCover
              record={book}
              title={book.title}
              alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-primary">
              New for teens and young adults
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">
              {book.title}
            </h2>
            {book.short_description && (
              <p className="mt-1.5 text-sm text-muted-foreground">{book.short_description}</p>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:underline">
            See the book <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
      </div>
    </section>
  );
}