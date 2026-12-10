import React from "react";
import { Link } from "react-router-dom";
import { Headphones, ListPlus } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { readingMinutes } from "@/lib/bookFilters";
import { ageText } from "@/lib/ageBands";
import { listenPath } from "@/lib/listenQueue";

// One narrated book on the Listen shelf: its cover, how long it is, the way into
// Listen mode, and the way to line it up behind what is already queued.
export default function ListenBookCard({ book, queued, onAdd }) {
  const minutes = readingMinutes(book);
  const pages = Number(book.pageCount) || 0;
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card soft-shadow">
      <Link to={listenPath(book)} className="block bg-muted">
        <div className="aspect-[2/3] w-full">
          <BookCover record={book} title={book.title} zoom />
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="font-display text-base font-extrabold leading-snug text-foreground">
          <Link to={listenPath(book)} className="hover:text-primary">
            {book.title}
          </Link>
        </h3>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          {[ageText(book), minutes ? `≈ ${minutes} min` : pages ? `${pages} pages` : ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <Link
            to={listenPath(book)}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Headphones className="h-4 w-4" /> Listen
          </Link>
          <button
            type="button"
            onClick={() => onAdd(book)}
            disabled={queued}
            aria-label={queued ? `${book.title} is already in the queue` : `Add ${book.title} to play next`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            <ListPlus className="h-4 w-4" />
            <span className="hidden sm:inline">{queued ? "Queued" : "Play next"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}