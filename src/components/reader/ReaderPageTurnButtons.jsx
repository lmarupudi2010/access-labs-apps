import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ReaderPageTracker from "@/components/reader/ReaderPageTracker";

// Large Back / Next Page buttons under the spread, with the page position
// beside them, so the way forward, the way back and "where am I" are always on
// screen in both reading modes — never hidden behind the fading chrome. The
// buttons carry colour so a child can see at once which one turns the page:
// teal for the way forward, warm cream for the way back, amber for the page
// position. Big tap targets (well over 44px), plain words, focusable by
// keyboard; the edge chevrons and arrow keys stay available either way.
//
// In a self-read (classroom) session the controls are a size bigger and the
// page position becomes a tracker strip, so a child turning the pages alone can
// see how much of the book is behind them and how much is left.
export default function ReaderPageTurnButtons({
  onPrev,
  onNext,
  atStart,
  atEnd,
  page,
  total,
  classroom = false,
}) {
  const showPosition = Number.isFinite(page) && Number.isFinite(total) && total > 0;
  const buttonBase = classroom
    ? "min-h-[64px] rounded-full font-semibold text-lg shadow-md transition-colors"
    : "min-h-[56px] rounded-full font-semibold text-base shadow-md transition-colors";

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-28 z-30 flex flex-col items-center gap-2.5">
      {showPosition && (
        classroom ? (
          <ReaderPageTracker page={page} total={total} />
        ) : (
          <span
            aria-live="polite"
            className="reader-meta normal-case rounded-full bg-[#FBEFD6] px-3 py-1 text-[#8A5A12] shadow-sm ring-1 ring-[#E9C87F]/70"
          >
            Page {page} of {total}
          </span>
        )
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={atStart}
          aria-label="Previous page"
          className={`inline-flex items-center gap-2 border-2 border-[#2D6A6A]/25 bg-white/95 text-[#2D6A6A] hover:bg-[#E9F2F1] disabled:opacity-40 disabled:shadow-none ${buttonBase} ${
            classroom ? "px-7" : "px-6"
          }`}
        >
          <ChevronLeft className="w-6 h-6" strokeWidth={1.8} /> Back
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label={atEnd ? "Finish the book" : "Next page"}
          className={`inline-flex items-center gap-2 bg-primary text-primary-foreground shadow-primary/25 hover:bg-primary/90 ${buttonBase} ${
            classroom ? "px-9" : "px-7"
          }`}
        >
          {atEnd ? "Finish" : "Next Page"} <ChevronRight className="w-6 h-6" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}