import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Large Back / Next Page buttons under the spread. They stay on screen in both
// reading modes (Read to Me and Read by Myself) so the way forward and back is
// always one plain tap away, never hidden behind the fading chrome. Big tap
// targets, plain words, focusable by keyboard; the edge chevrons and arrow keys
// stay available either way.
export default function ReaderPageTurnButtons({ onPrev, onNext, atStart, atEnd }) {
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-28 z-30 flex items-center gap-3">
      <button
        type="button"
        onClick={onPrev}
        disabled={atStart}
        className="inline-flex items-center gap-2 min-h-[56px] px-6 rounded-full reader-floatbar reader-ghost font-semibold text-base disabled:opacity-40"
      >
        <ChevronLeft className="w-6 h-6" strokeWidth={1.8} /> Back
      </button>
      <button
        type="button"
        onClick={onNext}
        className="inline-flex items-center gap-2 min-h-[56px] px-7 rounded-full reader-floatbar reader-ghost font-semibold text-base"
      >
        {atEnd ? "Finish" : "Next Page"} <ChevronRight className="w-6 h-6" strokeWidth={1.8} />
      </button>
    </div>
  );
}