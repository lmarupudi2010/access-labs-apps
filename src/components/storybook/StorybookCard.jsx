import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Play } from "lucide-react";
import { Image } from "@/components/ui/image";

// Card for an imported storybook in the library grid. Shows cover, title,
// page count, and a Continue/Read affordance. Optional progress bar from the
// reader's ReadingProgress record.

export default function StorybookCard({ book, progress }) {
  const pct = Math.max(0, Math.min(100, progress?.completionPct || 0));
  const started = !!(
    progress &&
    (progress.currentPage > 1 || progress.highestPage > 1)
  );

  return (
    <Link
      to={`/Storybooks/${book.id}`}
      className="group block rounded-2xl bg-card border border-border overflow-hidden soft-shadow hover:soft-shadow-lg transition-shadow"
    >
      <div className="aspect-[4/3] bg-muted overflow-hidden">
        {book.coverImageUrl ? (
          <Image
            src={book.coverImageUrl}
            alt={`Cover of ${book.title}`}
            className="w-full h-full group-hover:scale-[1.02] transition-transform duration-500"
            fittingType="fit"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-12 h-12 text-muted-foreground/30" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-extrabold text-foreground line-clamp-2 leading-tight">
          {book.title}
        </h3>
        {book.author && (
          <p className="text-sm text-muted-foreground mt-0.5">by {book.author}</p>
        )}
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {book.pageCount || 0} pages
          </span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
            {started && <Play className="w-4 h-4" />}
            {started ? "Continue" : "Read"}
          </span>
        </div>
        {pct > 0 && (
          <div className="mt-2 h-1.5 w-full bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
    </Link>
  );
}