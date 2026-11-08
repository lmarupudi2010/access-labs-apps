import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Star } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";

// One spotlighted title in the home page gallery: the cover, the rating families
// gave it, and — when a parent left a note long enough to quote — their own words
// directly under that book. The proof therefore sits with the title it is about
// instead of somewhere else on the page.
export default function FeaturedTitleCard({ to, cover, title, meta, average, count, quote }) {
  const quoteBody = (quote?.body || "").trim();

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card soft-shadow transition-transform duration-300 hover:-translate-y-1">
      <Link
        to={to}
        className="relative block aspect-[4/5] bg-muted overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label={title}
      >
        {hasText(cover) ? (
          <BookCover src={cover} alt={`Cover of ${title}`} zoom />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <BookOpen className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        {average > 0 && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold text-primary backdrop-blur">
            <Star className="w-3 h-3 fill-current" aria-hidden="true" />
            {average.toFixed(1)}
            {count > 1 && <span className="font-semibold text-muted-foreground">({count})</span>}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <h4 className="text-sm font-bold leading-snug text-foreground line-clamp-2">
          <Link
            to={to}
            className="hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {title}
          </Link>
        </h4>
        {hasText(meta) && <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{meta}</p>}

        {quoteBody && (
          <figure className="mt-3 rounded-xl bg-secondary/60 p-3">
            <blockquote className="text-xs leading-relaxed text-foreground/80 line-clamp-4">
              &ldquo;{quoteBody}&rdquo;
            </blockquote>
            {hasText(quote?.reviewerName) && (
              <figcaption className="mt-2 text-[11px] font-semibold text-muted-foreground">
                {quote.reviewerName}
              </figcaption>
            )}
          </figure>
        )}
      </div>
    </article>
  );
}