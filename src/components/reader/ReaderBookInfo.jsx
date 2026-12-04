import React from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Which book is open: its title, its author and a one-line summary, with the
// way to the next or previous book of the series. It sits in the reader's
// control panel, so a grown-up can always see what is being read and move on
// without going back to the library.
function BookJump({ book, direction }) {
  const prev = direction === "prev";
  const Icon = prev ? ChevronLeft : ChevronRight;
  if (!book) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#1C2B2B]/10 text-[#5C6B6A]/35"
      >
        <Icon className="h-4 w-4" strokeWidth={1.6} />
      </span>
    );
  }
  const label = `${prev ? "Previous" : "Next"} book: ${book.title}`;
  return (
    <Link
      to={`/read-along/${book.id}`}
      aria-label={label}
      title={label}
      className="reader-ghost inline-flex h-8 items-center gap-0.5 rounded-full px-2 reader-meta"
    >
      {prev && <Icon className="h-4 w-4" strokeWidth={1.6} />}
      <span className="hidden sm:inline">{prev ? "Previous book" : "Next book"}</span>
      {!prev && <Icon className="h-4 w-4" strokeWidth={1.6} />}
    </Link>
  );
}

export default function ReaderBookInfo({ book, prevBook = null, nextBook = null, className = "" }) {
  const title = (book?.title || "").trim();
  const author = (book?.author || "").trim();
  const summary = (book?.summary || book?.short_description || book?.description || "").trim();

  if (!title) return null;

  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        <p className="reader-display truncate text-[15px] font-semibold text-[#1C2B2B]">{title}</p>
        {author && <p className="reader-meta mt-0.5 truncate text-[#A8842F]">by {author}</p>}
        {summary && (
          <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-[#5C6B6A]">{summary}</p>
        )}
      </div>
      {(prevBook || nextBook) && (
        <div className="flex shrink-0 items-center gap-1">
          <BookJump book={prevBook} direction="prev" />
          <BookJump book={nextBook} direction="next" />
        </div>
      )}
    </div>
  );
}