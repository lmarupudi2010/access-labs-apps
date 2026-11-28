import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";

// The top "Up next" pick, shown larger than the rest of the row.
export default function UpNextTopCard({ pick }) {
  return (
    <div className="rounded-2xl border border-primary/25 bg-card p-4 sm:p-5 soft-shadow">
      <div className="flex gap-4">
        <Link
          to={`/read-along/${pick.id}`}
          className="w-24 sm:w-32 shrink-0 aspect-[2/3] rounded-xl overflow-hidden border border-border bg-muted"
        >
          <BookCover src={pick.coverImageUrl} title={pick.title} alt={`Cover of ${pick.title}`} />
        </Link>
        <div className="min-w-0 flex-1">
          {pick.label ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/20 px-2.5 py-1 text-[11px] font-bold text-accent-foreground">
              {pick.challenge ? <Sparkles className="w-3 h-3" /> : null}
              {pick.label}
            </span>
          ) : null}
          <h3 className="mt-2 text-lg sm:text-xl font-extrabold text-foreground leading-tight">
            {pick.title}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <ReadingLevelBadge level={pick.reading_level} />
            {pick.ageRange ? <span>{pick.ageRange}</span> : null}
          </div>
          <Link
            to={`/read-along/${pick.id}`}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Start reading <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}