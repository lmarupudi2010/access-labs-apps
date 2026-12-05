import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Layers } from "lucide-react";
import { bookPath } from "@/lib/bookFilters";
import { hasText } from "@/lib/homeUtils";

// The title before and the title after, in the series' own reading order, so a
// family reading through a collection can keep going from the foot of a book
// page without going back to the shelf. Sits at the very bottom of the page.
function Step({ book, direction }) {
  const previous = direction === "prev";
  return (
    <Link
      to={bookPath(book)}
      className="group flex min-w-0 items-center gap-3 rounded-xl border border-border bg-secondary/40 p-3 transition-colors hover:border-primary/40 hover:bg-secondary/70"
    >
      {previous && (
        <ArrowLeft className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:-translate-x-0.5" />
      )}
      <span className={`min-w-0 flex-1 ${previous ? "" : "sm:text-right"}`}>
        <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          {previous ? "Previous in series" : "Next in series"}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-sm font-bold text-foreground group-hover:text-primary">
          {book.title}
        </span>
      </span>
      {!previous && (
        <ArrowRight className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
      )}
    </Link>
  );
}

export default function SeriesNavBar({ books, currentBookId, seriesName, seriesPath, total }) {
  const order = Array.isArray(books) ? books : [];
  if (order.length < 2) return null;

  const position = order.findIndex((b) => b.id === currentBookId);
  if (position < 0) return null;

  const previous = position > 0 ? order[position - 1] : null;
  const next = position < order.length - 1 ? order[position + 1] : null;
  if (!previous && !next) return null;

  const count = Number.isFinite(total) ? total : order.length;

  return (
    <nav aria-label="Series navigation" className="mt-12 rounded-2xl border border-border bg-card soft-shadow">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-foreground">
          <Layers className="h-4 w-4 text-primary" />
          {hasText(seriesName) ? seriesName : "This series"}
          <span className="font-semibold text-muted-foreground">
            · Book {position + 1} of {count}
          </span>
        </p>
        {hasText(seriesPath) && (
          <Link to={seriesPath} className="text-sm font-semibold text-primary hover:underline">
            All {count} {count === 1 ? "book" : "books"}
          </Link>
        )}
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        {previous ? <Step book={previous} direction="prev" /> : <span className="hidden sm:block" />}
        {next ? <Step book={next} direction="next" /> : <span className="hidden sm:block" />}
      </div>
    </nav>
  );
}