import React from "react";
import { Link } from "react-router-dom";
import BookCover from "@/components/shared/BookCover";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";

// One of the smaller picks after the top choice: cover, title, its one-line reason.
export default function UpNextMiniCard({ pick }) {
  return (
    <Link
      to={`/read-along/${pick.id}`}
      className="flex gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/50 transition-colors"
    >
      <div className="w-14 shrink-0 aspect-[2/3] rounded-lg overflow-hidden border border-border bg-muted">
        <BookCover src={pick.coverImageUrl} title={pick.title} alt={`Cover of ${pick.title}`} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-foreground leading-snug line-clamp-2">{pick.title}</p>
        {pick.label ? (
          <p className="mt-1 text-[11px] font-semibold text-accent-foreground">{pick.label}</p>
        ) : null}
        <div className="mt-1.5">
          <ReadingLevelBadge level={pick.reading_level} />
        </div>
      </div>
    </Link>
  );
}