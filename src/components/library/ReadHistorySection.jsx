import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, BookOpen } from "lucide-react";
import BookCover from "@/components/shared/BookCover";

function dateText(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// What has been read and when: every book with progress, newest first, with the
// day it was last opened and how far the child got.
export default function ReadHistorySection({ progress, booksById, finishedIds }) {
  const rows = (progress || [])
    .filter((p) => booksById[p.bookId] && (p.lastReadAt || p.completedAt))
    .sort(
      (a, b) =>
        new Date(b.lastReadAt || b.completedAt || 0) - new Date(a.lastReadAt || a.completedAt || 0)
    )
    .slice(0, 12);

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Open a story and it will appear here.</p>;
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((p) => {
        const book = booksById[p.bookId];
        const done = Boolean(p.completedAt) || finishedIds.has(book.id);
        const pct = Math.max(0, Math.min(100, Math.round(p.completionPct || 0)));
        const page = Math.max(1, p.currentPage || 1);
        return (
          <li
            key={p.id}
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
              <p className="text-xs text-muted-foreground mt-0.5">
                {done ? "Finished" : `${pct}% read`}
                {dateText(p.lastReadAt || p.completedAt)
                  ? ` · ${dateText(p.lastReadAt || p.completedAt)}`
                  : ""}
              </p>
            </div>
            <Link
              to={`/read-along/${book.id}?page=${done ? 1 : page}`}
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
            >
              {done ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <BookOpen className="w-4 h-4" />
              )}
              {done ? "Read again" : "Continue"}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}