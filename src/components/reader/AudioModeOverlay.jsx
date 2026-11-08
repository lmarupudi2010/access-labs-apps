import React, { useCallback, useEffect, useState } from "react";
import {
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Moon,
  Loader2,
  Headphones,
  Mic,
} from "lucide-react";
import useAudioMode from "@/hooks/reader/useAudioMode";

function clock(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Audio mode: the reader as a listening experience. A dark overlay keeps the
// screen calm while narration plays; tapping it brings the controls back. The
// list jumps between the book's own pages (its data carries no chapter titles,
// so pages — the real structure — are what is listed), and the sleep timer
// fades the narration out and stops it.
export default function AudioModeOverlay({
  open,
  book,
  pages,
  pageIndex,
  onClose,
  onJump,
  onNext,
  onPrev,
  isPlaying,
  isPaused,
  isLoading,
  onPlayPause,
  hasRecordedAudio,
  changeVolume,
  volume,
  onStop,
}) {
  const [chromeVisible, setChromeVisible] = useState(true);
  const hideTimerRef = React.useRef(null);

  const revealChrome = useCallback(() => {
    setChromeVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setChromeVisible(false), 5000);
  }, []);

  useEffect(() => {
    if (!open) return;
    revealChrome();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [open, revealChrome]);

  const audio = useAudioMode({
    open,
    book,
    isPlaying,
    volume,
    changeVolume,
    onPlayPause,
    onJump,
    onNext,
    onPrev,
    onStop,
  });

  if (!open) return null;

  const page = pages[pageIndex];
  const pageNumber = page?.pageNumber || pageIndex + 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Audio mode — ${book?.title || "read-along"}`}
      onClick={revealChrome}
      className="fixed inset-0 z-[70] bg-[#0B1F1F]/97 text-white flex flex-col items-center justify-between px-5 pt-6 pb-8"
    >
      {/* Tapping the dimmed area reveals the controls again. */}
      {!chromeVisible && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="text-white/45 text-sm">Tap for controls</p>
        </div>
      )}

      <div
        className={`w-full max-w-md flex items-center justify-between transition-opacity duration-300 ${
          chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-white/60">
          <Headphones className="w-4 h-4" /> Audio mode
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close audio mode"
          className="w-10 h-10 -mr-2 inline-flex items-center justify-center rounded-full hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="w-full max-w-md text-center my-4">
        <h2 className="text-2xl font-bold leading-snug text-balance">{book?.title}</h2>
        <p className="mt-1.5 text-sm text-white/60">
          Page {pageNumber} of {pages.length}
        </p>
        {!hasRecordedAudio && (
          <p className="mt-4 inline-flex items-start gap-2 text-left text-xs text-white/70 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <Mic className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              Device voice — this book has no recorded narration yet, so the words are read by
              your device&rsquo;s own voice.
            </span>
          </p>
        )}
      </div>

      {/* Transport */}
      <div
        className={`flex items-center justify-center gap-6 transition-opacity duration-300 ${
          chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={onPrev}
          disabled={pageIndex <= 0}
          aria-label="Previous page"
          className="w-12 h-12 inline-flex items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30"
        >
          <SkipBack className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={onPlayPause}
          aria-label={isPlaying ? "Pause narration" : "Play narration"}
          className="w-16 h-16 inline-flex items-center justify-center rounded-full bg-white text-[#0B1F1F] shadow-lg"
        >
          {isLoading ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-7 h-7" />
          ) : (
            <Play className="w-7 h-7 ml-0.5" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={pageIndex >= pages.length - 1}
          aria-label="Next page"
          className="w-12 h-12 inline-flex items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30"
        >
          <SkipForward className="w-6 h-6" />
        </button>
      </div>

      {/* Sleep timer + page list */}
      <div
        className={`w-full max-w-md transition-opacity duration-300 ${
          chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-white/55">
            <Moon className="w-3.5 h-3.5" /> Sleep
          </span>
          <button
            type="button"
            onClick={() => audio.clearSleep()}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
              audio.sleepMinutes ? "border-white/25 text-white/80" : "border-white bg-white text-[#0B1F1F]"
            }`}
          >
            Off
          </button>
          {audio.sleepOptions.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => audio.startSleep(m)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                audio.sleepMinutes === m
                  ? "border-white bg-white text-[#0B1F1F]"
                  : "border-white/25 text-white/80"
              }`}
            >
              {m} min
            </button>
          ))}
          {audio.sleepMinutes ? (
            <span className="text-xs text-white/55">stops in {clock(audio.remainingMs)}</span>
          ) : null}
        </div>

        <div className="mt-4 max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-white/5">
          {pages.map((p, i) => {
            const active = i === pageIndex;
            return (
              <button
                key={p.bookPageId || `page-${i}`}
                type="button"
                onClick={() => {
                  audio.jumpTo?.(i);
                  revealChrome();
                }}
                className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left border-b border-white/5 last:border-b-0 ${
                  active ? "bg-white/10 font-semibold" : "hover:bg-white/5"
                }`}
              >
                <span>Page {p.pageNumber || i + 1}</span>
                {active && isPlaying ? (
                  <span className="text-[11px] uppercase tracking-wider text-white/60">playing</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-white/45">
          This book&rsquo;s data has no chapter titles, so the list follows its pages.
        </p>
      </div>
    </div>
  );
}