import React from "react";
import { X } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// Sticky reader header: exit, book title/author, page position, progress bar.
export default function ReaderTopBar({ book, pageIndex, totalPages, progressPct, onExit }) {
  return (
    <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
      <div className="container-pad mx-auto max-w-4xl flex items-center gap-3 py-3">
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit reader"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-5 h-5" /> Exit
        </button>
        <div className="min-w-0 flex-1 text-center px-2">
          <h1 className="font-extrabold text-foreground truncate text-base md:text-lg">{book?.title}</h1>
          {hasText(book?.author) && <p className="text-xs text-muted-foreground truncate">by {book.author}</p>}
        </div>
        <div className="w-16 text-right text-xs font-semibold text-muted-foreground">
          {pageIndex + 1} / {totalPages}
        </div>
      </div>
      <div className="h-1 w-full bg-muted">
        <div className="h-full bg-accent transition-all duration-300" style={{ width: `${progressPct}%` }} />
      </div>
    </header>
  );
}