import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Printer, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath } from "@/lib/bookFilters";
import { findBookPrintable } from "@/lib/bookPrintable";

// One title an admin has flagged with is_pick_of_month. Nothing is flagged by
// default, so the card renders nothing at all until a book is chosen.
export default function PickOfTheMonth({ className = "mt-10" }) {
  const [book, setBook] = useState(null);
  const [printable, setPrintable] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ is_pick_of_month: true, isPublished: true }, "-updated_date", 1)
      .then(async (rows) => {
        const items = rows?.items || rows || [];
        const pick = items[0];
        if (cancelled || !pick) return;
        setBook(pick);
        const sheet = await findBookPrintable(pick).catch(() => null);
        if (!cancelled) setPrintable(sheet || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!book) return null;

  return (
    <section className={`container-pad mx-auto max-w-pad ${className}`}>
      <div className="rounded-3xl border border-border bg-card p-5 soft-shadow md:p-8">
        <div className="grid gap-6 md:grid-cols-[180px_1fr] md:items-center md:gap-8">
          <Link
            to={bookPath(book)}
            className="mx-auto block w-40 overflow-hidden rounded-xl border border-border bg-muted md:mx-0 md:w-full"
          >
            <div className="aspect-[2/3]">
              <BookCover
                record={book}
                title={book.title}
                alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
              />
            </div>
          </Link>

          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/20 px-3 py-1.5 text-xs font-bold text-foreground">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Pick of the month
            </span>
            <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight text-foreground md:text-3xl">
              {book.title}
            </h2>
            {hasText(ageText(book)) && (
              <p className="mt-1 text-sm font-semibold text-muted-foreground">{ageText(book)}</p>
            )}
            {hasText(book.short_description) && (
              <p className="mt-3 max-w-xl text-foreground/80">{book.short_description}</p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link to="/books" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline underline-offset-2">
                See all
              </Link>
              <Link
                to={bookPath(book)}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Read free sample <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {printable && (
                <Link
                  to={`/printables/${printable.slug || printable.id}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-border bg-background px-5 py-3 font-semibold text-foreground hover:border-primary/40 transition-colors"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" /> Print the activity
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}