import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Headphones,
  Info,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import ReaderBookInfo from "@/components/reader/ReaderBookInfo";
import ReaderNarrationControls from "@/components/reader/ReaderNarrationControls";
import ReaderPageTracker from "@/components/reader/ReaderPageTracker";
import ReaderPlayButton from "@/components/reader/ReaderPlayButton";

// Every book's controls, in one strip under the page. The strip is part of
// the reader's own column and never floats, so no button can sit on top of a
// picture or its words.
//
// A large screen shows every control in the row. A phone or an upright tablet
// keeps Back, Play, Next Page and a Controls button in the row; Controls opens
// the rest just above it, and the page makes room instead of being covered.
export default function ReaderControlStrip({
  book,
  prevBook = null,
  nextBook = null,
  page,
  total,
  onPrev,
  onNext,
  atStart,
  atEnd,
  progressPct,
  // A self-read (classroom) session: bigger buttons and the page tracker.
  classroom = false,
  // True when the screen has room for every control in one row.
  roomy = false,
  onOpenCompanion,
  onOpenSettings,
  onOpenAudioMode,
  showNarrationControls = false,
  narration,
  // The Read-for-Me player, when this book can be read aloud.
  player = null,
  // Rows that sit in the header on a large screen and in the panel on a small one.
  children = null,
}) {
  const [open, setOpen] = useState(false);

  const iconButton =
    "reader-ghost inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full";
  const pageButton = `inline-flex shrink-0 items-center gap-1 rounded-full font-semibold shadow-sm transition-colors ${
    classroom ? "min-h-12 text-base" : "min-h-11 text-sm"
  }`;

  const tools = (
    <>
      {showNarrationControls && <ReaderNarrationControls {...narration} />}
      {showNarrationControls && (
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
    </>
  );

  const MoreIcon = open ? X : roomy ? Info : SlidersHorizontal;
  const moreLabel = roomy ? "About this book" : "Controls";

  return (
    <footer
      data-testid="reader-control-strip"
      className="relative z-30 shrink-0 border-t border-[#1C2B2B]/10 bg-[#FFFDF7] px-3 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:px-4"
    >
      {open && (
        <div
          id="reader-more-controls"
          className="custom-scrollbar mx-auto mb-1.5 flex max-h-[45dvh] max-w-3xl flex-col items-center gap-2 overflow-y-auto border-b border-[#1C2B2B]/10 pb-2"
        >
          {!roomy && player}
          {children}
          {!roomy && (
            <div className="flex flex-wrap items-center justify-center gap-1">{tools}</div>
          )}
          <ReaderBookInfo
            book={book}
            prevBook={prevBook}
            nextBook={nextBook}
            className="w-full"
          />
        </div>
      )}

      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={atStart}
          aria-label="Previous page"
          className={`${pageButton} border-2 border-[#2D6A6A]/25 bg-white px-2.5 text-[#2D6A6A] hover:bg-[#E9F2F1] disabled:opacity-40 disabled:shadow-none sm:px-5`}
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.8} />
          <span className="hidden sm:inline">Back</span>
        </button>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          {roomy && player ? (
            <div className="min-w-[13rem] max-w-md flex-1">{player}</div>
          ) : (
            showNarrationControls && (
              <ReaderPlayButton
                onClick={narration.onPlayPause}
                isPlaying={narration.isPlaying}
                isPaused={narration.isPaused}
                loading={narration.narrationLoading}
                progressPct={progressPct}
              />
            )
          )}
          {classroom && (
            <div className="hidden sm:block">
              <ReaderPageTracker page={page} total={total} />
            </div>
          )}
          {!roomy && (
            <span
              aria-live="polite"
              className={`whitespace-nowrap text-[13px] font-semibold text-[#8A5A12] ${
                classroom ? "sm:hidden" : ""
              }`}
            >
              {page} of {total}
            </span>
          )}
          {roomy && <div className="flex shrink-0 items-center gap-0.5">{tools}</div>}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="reader-more-controls"
            aria-label={open ? `Close ${moreLabel.toLowerCase()}` : moreLabel}
            title={moreLabel}
            className={
              roomy
                ? iconButton
                : "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#1C2B2B]/15 bg-white px-3 text-[13px] font-semibold text-[#1C2B2B]"
            }
          >
            <MoreIcon className="h-5 w-5" strokeWidth={1.6} />
            {!roomy && <span className="hidden sm:inline">{open ? "Close" : moreLabel}</span>}
          </button>
        </div>

        <button
          type="button"
          onClick={onNext}
          aria-label={atEnd ? "Finish the book" : "Next page"}
          className={`${pageButton} bg-primary pl-4 pr-2.5 text-primary-foreground hover:bg-primary/90 sm:pl-6 sm:pr-4`}
        >
          {atEnd ? (
            "Finish"
          ) : (
            <>
              Next<span className="hidden sm:inline">&nbsp;Page</span>
            </>
          )}
          <ChevronRight className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </div>
    </footer>
  );
}
