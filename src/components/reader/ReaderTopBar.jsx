import React from "react";
import { X } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// Minimal transparent reader header that fades out with the chrome. The
// progress indicator is the thin gold line pinned to the viewport top in
// PageReader; this bar carries only the close button, the book title/author,
// and the page position in small caps.
export default function ReaderTopBar({ book, pageIndex, totalPages, progressPct, onExit, chromeVisible }) {
  return (
    <header
      className={`reader-chrome fixed top-0 inset-x-0 z-30 ${chromeVisible ? "" : "reader-chrome-hidden"}`}
    >
      <div className="mx-auto max-w-5xl flex items-center gap-4 px-6 py-4">
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit reader"
          className="reader-ghost inline-flex items-center justify-center w-9 h-9 rounded-full"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h1
            className="reader-display text-[15px] md:text-base font-medium text-[#F7F2E9] truncate"
            style={{ letterSpacing: "0.01em" }}
          >
            {book?.title}
          </h1>
          {hasText(book?.author) && (
            <p className="reader-meta text-[#C9A24B]/80 mt-1">{book.author}</p>
          )}
        </div>
        <div className="reader-meta text-[#E9E4D8]/70 w-28 text-right">
          Page {pageIndex + 1} of {totalPages}
        </div>
      </div>
    </header>
  );
}