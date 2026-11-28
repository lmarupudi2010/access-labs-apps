import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath } from "@/lib/bookFilters";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";

// Compact row of books, used for "More from this series" and "Similar themes".
// Renders nothing when there is nothing to show.
export default function BookRail({ title, books, viewAllTo, viewAllLabel = "View all" }) {
  if (!books || books.length === 0) return null;

  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">{title}</h2>
        {hasText(viewAllTo) && (
          <Link
            to={viewAllTo}
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
          >
            {viewAllLabel} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {books.slice(0, 4).map((book) => (
          <Link key={book.id} to={bookPath(book)} className="group">
            <div className="aspect-[2/3] rounded-xl overflow-hidden bg-muted border border-border">
              <BookCover
                record={book}
                title={book.title}
                alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
                zoom
                imgClassName="group-hover:scale-[1.04]"
              />
            </div>
            <h3 className="mt-3 text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors line-clamp-2">
              {book.title}
            </h3>
            {hasText(ageText(book)) && (
              <p className="text-xs text-muted-foreground mt-0.5">{ageText(book)}</p>
            )}
            <div className="mt-1.5">
              <ReadingLevelBadge book={book} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}