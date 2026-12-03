import React from "react";
import { ChevronLeft, ChevronRight, Play, Pause, Loader2 } from "lucide-react";
import { SPEEDS } from "@/lib/readerSpeeds";

// The narration strip under the reader header: the page (or chapter) menu with
// Back / Next either side of it, the three paces, Play, and the two text-size
// steps. One place for everything a listener reaches for mid-page.
const FONT_STEPS = ["small", "medium", "large", "xlarge"];

function Chip({ active, onClick, children, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 sm:px-3 py-1.5 rounded-full reader-meta transition-colors ${
        active ? "bg-[#A8842F] text-white" : "text-[#5C6B6A] hover:text-[#1C2B2B]"
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}

export default function ReaderNarrationBar({
  chapters = [],
  pageIndex,
  totalPages,
  onJump,
  onPrev,
  onNext,
  speed,
  onSpeedChange,
  isPlaying,
  onPlayPause,
  loading = false,
  disabled = false,
  fontSize,
  onFontStep,
  highlightOn = false,
  onToggleHighlight,
}) {
  // A long book offers its sections; a picture book offers its pages.
  const byChapter = chapters.length > 0;
  let current = byChapter ? 0 : pageIndex;
  if (byChapter) {
    chapters.forEach((chapter, i) => {
      if (chapter.index <= pageIndex) current = i;
    });
  }
  const fontIndex = Math.max(0, FONT_STEPS.indexOf(fontSize));

  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      <button
        type="button"
        onClick={onPrev}
        disabled={pageIndex <= 0}
        aria-label="Previous page"
        className="reader-ghost inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0"
      >
        <ChevronLeft className="w-4 h-4" strokeWidth={1.8} />
      </button>

      <label className="sr-only" htmlFor="reader-page-menu">
        {byChapter ? "Section" : "Page"}
      </label>
      <select
        id="reader-page-menu"
        value={current}
        onChange={(e) => onJump(byChapter ? chapters[Number(e.target.value)].index : Number(e.target.value))}
        className="h-9 max-w-[13rem] rounded-full border border-[#1C2B2B]/15 bg-white/70 px-3 text-[13px] font-semibold text-[#1C2B2B] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8842F]/50"
      >
        {byChapter
          ? chapters.map((chapter, i) => (
              <option key={`${chapter.index}-${i}`} value={i}>
                {chapter.label}
              </option>
            ))
          : Array.from({ length: totalPages }, (_, i) => (
              <option key={i} value={i}>
                Page {i + 1}
              </option>
            ))}
      </select>

      <button
        type="button"
        onClick={onNext}
        disabled={pageIndex + 1 >= totalPages}
        aria-label="Next page"
        className="reader-ghost inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0"
      >
        <ChevronRight className="w-4 h-4" strokeWidth={1.8} />
      </button>

      <div
        role="group"
        aria-label="Narration speed"
        className="inline-flex items-center rounded-full border border-[#1C2B2B]/15 bg-white/60 p-0.5"
      >
        {SPEEDS.map((s) => (
          <Chip key={s.key} active={speed === s.key} onClick={() => onSpeedChange(s.key)}>
            {s.label}
          </Chip>
        ))}
      </div>

      {/* Words highlight as they are read, on by default. It switches the same
          preference the settings panel holds, so the two never disagree. */}
      {typeof onToggleHighlight === "function" && (
        <Chip
          active={highlightOn}
          onClick={onToggleHighlight}
          aria-label="Highlight words as they are read"
          title={highlightOn ? "Words are highlighted as they are read" : "Highlighting is off"}
        >
          Highlight
        </Chip>
      )}

      <button
        type="button"
        onClick={onPlayPause}
        disabled={disabled || loading}
        aria-label={isPlaying ? "Pause narration" : "Play narration"}
        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#2D6A6A] text-white text-[13px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
        ) : isPlaying ? (
          <Pause className="w-4 h-4" strokeWidth={2} />
        ) : (
          <Play className="w-4 h-4" strokeWidth={2} />
        )}
        <span className="hidden sm:inline">{isPlaying ? "Pause" : "Play"}</span>
      </button>

      <div
        role="group"
        aria-label="Text size"
        className="inline-flex items-center rounded-full border border-[#1C2B2B]/15 bg-white/60 p-0.5"
      >
        <button
          type="button"
          onClick={() => onFontStep(-1)}
          disabled={fontIndex === 0}
          aria-label="Smaller text"
          className="reader-ghost px-2.5 py-1.5 rounded-full reader-meta disabled:opacity-30"
        >
          A-
        </button>
        <button
          type="button"
          onClick={() => onFontStep(1)}
          disabled={fontIndex === FONT_STEPS.length - 1}
          aria-label="Larger text"
          className="reader-ghost px-2.5 py-1.5 rounded-full reader-meta disabled:opacity-30"
        >
          A+
        </button>
      </div>
    </div>
  );
}