import React from "react";
import { ChevronLeft, ChevronRight, Settings, Sparkles } from "lucide-react";
import ReaderNarrationControls from "@/components/reader/ReaderNarrationControls";

// Sticky reader footer: always-available page turn and settings, plus the
// narration controls while narration is relevant (Read-to-Me mode or playing).
export default function ReaderFooterBar({
  pageIndex,
  totalPages,
  onPrev,
  onNext,
  onOpenSettings,
  onOpenCompanion,
  showNarrationControls,
  narration,
}) {
  return (
    <footer className="sticky bottom-0 z-30 bg-background/95 backdrop-blur border-t border-border">
      <div className="container-pad mx-auto max-w-4xl py-3 flex flex-wrap items-center justify-center gap-2 md:gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={pageIndex <= 0}
          aria-label="Previous page"
          className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label={pageIndex + 1 >= totalPages ? "Finish book" : "Next page"}
          className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
        {showNarrationControls && <ReaderNarrationControls {...narration} />}
        <button
          type="button"
          onClick={onOpenCompanion}
          aria-label="Read-along companion"
          className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-accent/20 text-accent-foreground hover:bg-accent/30 transition-colors"
        >
          <Sparkles className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Reader settings"
          className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>
    </footer>
  );
}