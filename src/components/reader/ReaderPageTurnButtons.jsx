import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Large Previous / Next buttons under the spread, for a reader who chooses the
// "Buttons" page-turning method: big tap targets, plain words, and focusable by
// keyboard. The edge chevrons and arrow keys stay available either way.
export default function ReaderPageTurnButtons({ onPrev, onNext, atStart, atEnd, chromeVisible = true }) {
  return (
    <div
      className={`reader-chrome fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-28 z-30 flex items-center gap-3 ${
        chromeVisible ? "" : "reader-chrome-hidden"
      }`}
    >
      <button
        type="button"
        onClick={onPrev}
        disabled={atStart}
        className="inline-flex items-center gap-2 min-h-[56px] px-6 rounded-full reader-floatbar reader-ghost font-semibold text-base disabled:opacity-40"
      >
        <ChevronLeft className="w-6 h-6" strokeWidth={1.8} /> Previous
      </button>
      <button
        type="button"
        onClick={onNext}
        className="inline-flex items-center gap-2 min-h-[56px] px-7 rounded-full reader-floatbar reader-ghost font-semibold text-base"
      >
        {atEnd ? "Finish" : "Next"} <ChevronRight className="w-6 h-6" strokeWidth={1.8} />
      </button>
    </div>
  );
}