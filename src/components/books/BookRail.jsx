import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath } from "@/lib/bookFilters";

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
            <div className="aspect-[3/4] rounded-xl overflow-hidden bg-muted border border-border">
              {book.coverImageUrl ? (
                <Image
                  src={book.coverImageUrl}
                  alt={`Cover of ${book.title} by Namu Marupudi`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  fittingType="fill"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                  <BookOpen className="w-8 h-8" strokeWidth={1.5} />
                </div>
              )}
            </div>
            <h3 className="mt-3 text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors line-clamp-2">
              {book.title}
            </h3>
            {hasText(ageText(book)) && (
              <p className="text-xs text-muted-foreground mt-0.5">{ageText(book)}</p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}