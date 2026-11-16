import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Large Back / Next Page buttons under the spread, with the page position
// beside them, so the way forward, the way back and "where am I" are always on
// screen in both reading modes — never hidden behind the fading chrome. The
// buttons carry colour so a child can see at once which one turns the page:
// teal for the way forward, warm cream for the way back, amber for the page
// position. Big tap targets (well over 44px), plain words, focusable by
// keyboard; the edge chevrons and arrow keys stay available either way.
export default function ReaderPageTurnButtons({ onPrev, onNext, atStart, atEnd, page, total }) {
  const showPosition = Number.isFinite(page) && Number.isFinite(total) && total > 0;

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-28 z-30 flex flex-col items-center gap-2">
      {showPosition && (
        <span
          aria-live="polite"
          className="reader-meta rounded-full bg-[#FBEFD6] px-3 py-1 text-[#8A5A12] shadow-sm ring-1 ring-[#E9C87F]/70"
        >
          Page {page} of {total}
        </span>
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={atStart}
          className="inline-flex items-center gap-2 min-h-[56px] px-6 rounded-full border-2 border-[#2D6A6A]/25 bg-white/95 text-[#2D6A6A] font-semibold text-base shadow-md hover:bg-[#E9F2F1] disabled:opacity-40 disabled:shadow-none transition-colors"
        >
          <ChevronLeft className="w-6 h-6" strokeWidth={1.8} /> Back
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 min-h-[56px] px-7 rounded-full bg-primary text-primary-foreground font-semibold text-base shadow-lg shadow-primary/25 hover:bg-primary/90 transition-colors"
        >
          {atEnd ? "Finish" : "Next Page"} <ChevronRight className="w-6 h-6" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}