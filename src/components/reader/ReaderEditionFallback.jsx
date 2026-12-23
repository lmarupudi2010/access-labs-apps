import React from "react";
import { ArrowLeft } from "lucide-react";

// Last-resort reader for a book whose Read for Me edition could not be split
// into pages: the edition file itself is shown, inside the reader, so a
// published book never falls back to a "coming soon" placeholder. The edition
// owns its own pagination and Play control; the shell only frames it and offers
// the way back to the book.
export default function ReaderEditionFallback({ book, onExit }) {
  const url = String(book?.readAlongUrl || "").trim();

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-border px-3 py-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          aria-label="Back to stories"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="truncate text-sm font-semibold text-foreground">{book?.title || "Read for Me"}</p>
      </div>
      <iframe
        title={`Read for Me: ${book?.title || ""}`}
        src={url}
        sandbox="allow-scripts allow-same-origin allow-popups allow-downloads"
        className="flex-1 w-full h-full border-0 bg-white"
      />
    </div>
  );
}