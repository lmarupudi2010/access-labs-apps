import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath } from "@/lib/bookFilters";

// "More in this series" on a book page. It knows the whole series in reading
// order, so it can lead with the next volume and then list the rest with the
// position each one holds. Renders nothing for a stand-alone title.
export default function MoreInSeries({ books, currentBookId, seriesName, seriesPath }) {
  const order = Array.isArray(books) ? books : [];
  if (order.length < 2) return null;

  const position = order.findIndex((b) => b.id === currentBookId);
  const others = order.filter((b) => b.id !== currentBookId);
  if (others.length === 0) return null;

  const next = position >= 0 ? order[position + 1] : null;
  const rest = others.filter((b) => !next || b.id !== next.id).slice(0, 6);

  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">More in this series</h2>
          <p className="mt-2 text-sm font-semibold text-muted-foreground">
            {hasText(seriesName) ? `${seriesName} · ` : ""}
            {position >= 0 ? `Book ${position + 1} of ${order.length}` : `${order.length} books`}
          </p>
        </div>
        {hasText(seriesPath) && (
          <Link
            to={seriesPath}
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
          >
            All {order.length} books <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        )}
      </div>

      {next && (
        <Link
          to={bookPath(next)}
          className="group flex items-center gap-5 rounded-2xl bg-secondary/50 border border-border p-4 sm:p-5 soft-shadow hover:-translate-y-0.5 transition-transform duration-300"
        >
          <div className="w-20 sm:w-24 shrink-0 aspect-[3/4] rounded-xl overflow-hidden bg-muted border border-border">
            <BookCover
              record={next}
              title={next.title}
              alt={`Cover of ${next.title}`}
              imgClassName="group-hover:scale-[1.04]"
            />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
              <BookOpen className="w-3.5 h-3.5" /> Read next · Book {position + 2}
            </span>
            <h3 className="mt-2 font-display text-lg font-extrabold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
              {next.title}
            </h3>
            {hasText(ageText(next)) && (
              <p className="mt-1 text-xs text-muted-foreground">{ageText(next)}</p>
            )}
          </div>
          <ArrowRight className="hidden sm:block w-5 h-5 shrink-0 text-primary group-hover:translate-x-1 transition-transform" />
        </Link>
      )}

      {rest.length > 0 && (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-5">
          {rest.map((book) => {
            const index = order.findIndex((b) => b.id === book.id);
            return (
              <Link key={book.id} to={bookPath(book)} className="group relative">
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-muted border border-border">
                  <BookCover
                    record={book}
                    title={book.title}
                    alt={`Cover of ${book.title}`}
                    zoom
                    imgClassName="group-hover:scale-[1.04]"
                  />
                </div>
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-card/90 border border-border text-[11px] font-bold text-foreground">
                  {index >= 0 ? index + 1 : "·"}
                </span>
                <h3 className="mt-3 text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors line-clamp-2">
                  {book.title}
                </h3>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}