import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath } from "@/lib/bookFilters";
import { booksAddedThisWeek } from "@/lib/newBooks";

// Books published in the last seven days, newest first. Nothing is hand-picked,
// so a book added today appears here without anyone touching the page.
export default function JustAddedShelf({
  className = "mt-10",
  title = "Just added",
  // False when the shelf sits inside a page that already has the page margins.
  contained = true,
  // When the library is filtered, this is the newest matching books. Left
  // unset, the shelf reads the twelve newest published books itself.
  books: givenBooks,
}) {
  const [books, setBooks] = useState([]);
  const provided = Array.isArray(givenBooks);

  useEffect(() => {
    if (provided) {
      setBooks(booksAddedThisWeek(givenBooks.filter((book) => book && book.isPublished !== false)).slice(0, 12));
      return undefined;
    }
    let cancelled = false;
    base44.entities.Book
      .filter({ isPublished: true }, "-created_date", 40)
      .then((rows) => {
        if (cancelled) return;
        const items = rows?.items || rows || [];
        setBooks(booksAddedThisWeek(items.filter((book) => book && book.isPublished !== false)).slice(0, 12));
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [provided, givenBooks]);

  if (books.length === 0) return null;

  return (
    <section className={`${contained ? "container-pad mx-auto max-w-pad " : ""}${className}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">{title}</h2>
        <Link
          to="/books?sort=newest"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          See all new books <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      {/* A swipeable rail on a phone, six across on a wide screen. */}
      <div className="hide-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
        {books.map((book) => (
          <Link
            key={book.id}
            to={bookPath(book)}
            className="group w-[42%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[15.5%]"
          >
            <div className="aspect-[2/3] overflow-hidden rounded-xl border border-border bg-muted">
              <BookCover
                record={book}
                title={book.title}
                alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
              />
            </div>
            <h3 className="mt-2.5 line-clamp-2 text-sm font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
              {book.title}
            </h3>
            {hasText(ageText(book)) && (
              <p className="mt-0.5 text-xs text-muted-foreground">{ageText(book)}</p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}