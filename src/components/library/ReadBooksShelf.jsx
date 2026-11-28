import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, CheckCircle2 } from "lucide-react";
import BookCover from "@/components/shared/BookCover";

// Every book this reader has opened, newest first, with the progress bar it
// reached. A finished book shows a full bar, so the shelf answers "how far did
// I get" for every title at a glance.
export default function ReadBooksShelf({ progress, booksById, finishedIds }) {
  const opened = (progress || [])
    .filter((p) => booksById[p.bookId])
    .sort(
      (a, b) =>
        new Date(b.lastReadAt || b.completedAt || 0) - new Date(a.lastReadAt || a.completedAt || 0)
    );

  // A book marked finished without a progress row still counts as read.
  const seen = new Set(opened.map((p) => p.bookId));
  const finishedOnly = [...(finishedIds || [])]
    .filter((id) => !seen.has(id) && booksById[id])
    .map((id) => ({ id: `finished-${id}`, bookId: id, completionPct: 100, finishedOnly: true }));

  const rows = [...opened, ...finishedOnly];

  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Books you open will appear here with how far you got.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => {
        const book = booksById[row.bookId];
        const done = row.finishedOnly || Boolean(row.completedAt) || finishedIds?.has?.(book.id);
        const pct = done ? 100 : Math.max(0, Math.min(100, Math.round(row.completionPct || 0)));
        const page = Math.max(1, row.currentPage || 1);
        return (
          <li
            key={row.id}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
          >
            <Link
              to={`/books/${book.id}`}
              className="w-10 aspect-[2/3] shrink-0 rounded-md overflow-hidden bg-muted border border-border"
            >
              <BookCover record={book} title={book.title} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground leading-snug line-clamp-1">{book.title}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs font-semibold text-muted-foreground tabular-nums w-9 text-right">
                  {pct}%
                </span>
              </div>
            </div>
            <Link
              to={`/read-along/${book.id}?page=${done ? 1 : page}`}
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
            >
              {done ? <CheckCircle2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
              {done ? "Read again" : "Continue"}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}