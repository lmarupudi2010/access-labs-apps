import React from "react";
import { Link } from "react-router-dom";
import BookCover from "@/components/shared/BookCover";
import FavouriteHeart from "@/components/books/FavouriteHeart";
import { ageText } from "@/lib/ageBands";

// One card in the dashboard's "Suggested for You" rail. The book is a pick the
// server engine made for one child, so the card carries that child's name and
// the engine's own reason (next in a series, a little challenge, a parent's pin)
// instead of a generic blurb.
export default function SuggestedBookTile({ pick, child, favourite = null }) {
  const reason =
    pick.label || ageText(pick) || (child.ageBand ? `Ages ${child.ageBand}` : "");

  return (
    <div className="group relative flex w-[210px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border bg-card soft-shadow transition-transform duration-300 hover:-translate-y-1 sm:w-[236px]">
      <Link to={`/books/${pick.id}`} className="flex flex-1 flex-col">
        <div className="relative aspect-[2/3] overflow-hidden bg-muted">
          <BookCover record={pick} title={pick.title} alt={`Cover of ${pick.title}`} zoom />
        </div>
        <div className="flex flex-1 flex-col p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            For {child.nickname}
          </p>
          <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary">
            {pick.title}
          </h3>
          {reason && (
            <p className="mt-auto pt-2 text-xs text-muted-foreground line-clamp-1">{reason}</p>
          )}
        </div>
      </Link>
      {favourite && (
        <FavouriteHeart
          saved={favourite.saved}
          busy={favourite.busy}
          onToggle={favourite.onToggle}
          title={pick.title}
          className="absolute right-2 top-2 z-10"
        />
      )}
    </div>
  );
}