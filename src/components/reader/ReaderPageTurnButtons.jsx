import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ReaderPageTracker from "@/components/reader/ReaderPageTracker";

// Back / Next Page sit above the bottom narration bar, with the page position
// beside them, so they never cover play, pause, or stop. They stay on screen
// when the rest of the chrome fades. Teal is the way forward, warm cream is
// the way back, amber is the page position. Tap targets stay at least 44px,
// with plain words, and they are focusable by keyboard. The edge chevrons and
// arrow keys stay available either way.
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
    ? "min-h-12 rounded-full font-semibold text-base shadow-md transition-colors"
    : "min-h-11 rounded-full font-semibold text-sm shadow-md transition-colors";

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-48 md:bottom-52 z-30 flex flex-col items-center gap-2">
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
          <ChevronLeft className="w-5 h-5" strokeWidth={1.8} /> Back
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label={atEnd ? "Finish the book" : "Next page"}
          className={`inline-flex items-center gap-2 bg-primary text-primary-foreground shadow-primary/25 hover:bg-primary/90 ${buttonBase} ${
            classroom ? "px-9" : "px-7"
          }`}
        >
          {atEnd ? "Finish" : "Next Page"} <ChevronRight className="w-5 h-5" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}