import React from "react";
import { ChevronLeft, ChevronRight, Headphones, Settings, Sparkles } from "lucide-react";
import ReaderPageTracker from "@/components/reader/ReaderPageTracker";
import ReaderNarrationControls from "@/components/reader/ReaderNarrationControls";
import ReaderBookInfo from "@/components/reader/ReaderBookInfo";
import ReaderSpeedSwitch from "@/components/reader/ReaderSpeedSwitch";

// The footer of a long book's page, in normal flow under the page card: where
// the reader is, the way back and forward, and the panels. Nothing here floats
// over the page, so the last line of text can always be scrolled into view.
export default function ReaderLongFormFooter({
  page,
  total,
  onPrev,
  onNext,
  atStart,
  atEnd,
  onOpenCompanion,
  onOpenSettings,
  onOpenAudioMode = null,
  showAudioMode = false,
  // The same narration controls the floating bar carries (replay, stop,
  // auto-read, speed, voice, volume), laid out in this row instead.
  showNarration = false,
  narration = null,
  // Which book is open, and the books either side of it in its series.
  book = null,
  prevBook = null,
  nextBook = null,
}) {
  const iconButton =
    "reader-ghost inline-flex h-10 w-10 items-center justify-center rounded-full shrink-0";
  const pageButton =
    "inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 sm:px-5 text-sm font-semibold shadow-sm transition-colors";

  return (
    <footer className="shrink-0 border-t border-[#1C2B2B]/10 bg-[#FFFDF7]/90 px-3 py-2 backdrop-blur">
      <ReaderBookInfo
        book={book}
        prevBook={prevBook}
        nextBook={nextBook}
        className="mx-auto max-w-5xl pb-1.5"
      />
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <ReaderPageTracker page={page} total={total} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {showNarration && narration && <ReaderNarrationControls {...narration} />}
          {showNarration && narration && (
            <ReaderSpeedSwitch speed={narration.speed} onChange={narration.onSpeedChange} />
          )}
          {showAudioMode && onOpenAudioMode && (
            <button
              type="button"
              onClick={onOpenAudioMode}
              aria-label="Audio mode — listen with the screen dimmed"
              className={iconButton}
            >
              <Headphones className="h-5 w-5" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCompanion}
            aria-label="Read-along companion"
            className={iconButton}
          >
            <Sparkles className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Reader settings"
            className={iconButton}
          >
            <Settings className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <span className="mx-1 hidden h-6 w-px bg-[#1C2B2B]/15 sm:block" />
          <button
            type="button"
            onClick={onPrev}
            disabled={atStart}
            aria-label="Previous page"
            className={`${pageButton} border-2 border-[#2D6A6A]/25 bg-white/95 text-[#2D6A6A] hover:bg-[#E9F2F1] disabled:opacity-40`}
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.8} /> Back
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label={atEnd ? "Finish the book" : "Next page"}
            className={`${pageButton} bg-primary text-primary-foreground hover:bg-primary/90`}
          >
            {atEnd ? "Finish" : "Next Page"}
            <ChevronRight className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </footer>
  );
}