import React from "react";
import { Loader2, Pause, Play, SkipBack, SkipForward } from "lucide-react";

function clock(ms) {
  const total = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// Listen mode's transport: the page scrubber, the play button and a page either
// side. The scrubber is the book's own page list, so a listener can drag
// straight to any page and carry on from there.
export default function ListenTransport({
  index,
  total,
  playing,
  loading,
  onToggle,
  onPrev,
  onNext,
  onSeek,
  sleepLeftMs = 0,
}) {
  const page = Math.min(total, index + 1);
  return (
    <div className="w-full max-w-xl">
      <label htmlFor="listen-scrubber" className="sr-only">
        Page
      </label>
      <input
        id="listen-scrubber"
        type="range"
        min={1}
        max={Math.max(1, total)}
        step={1}
        value={page}
        disabled={total < 2}
        onChange={(event) => onSeek(Number(event.target.value) - 1)}
        className="w-full cursor-pointer accent-accent"
      />
      <div className="mt-1 flex items-center justify-between text-xs font-semibold text-background/55">
        <span>
          Page {page} of {total || 1}
        </span>
        {sleepLeftMs > 0 ? <span>Sleep in {clock(sleepLeftMs)}</span> : <span>{Math.round(((index + 1) / (total || 1)) * 100)}%</span>}
      </div>

      <div className="mt-5 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={onPrev}
          disabled={index <= 0}
          aria-label="Previous page"
          className="flex h-12 w-12 items-center justify-center rounded-full text-background/80 transition-colors hover:bg-background/10 disabled:opacity-30"
        >
          <SkipBack className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "Pause" : "Play"}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : playing ? (
            <Pause className="h-6 w-6" />
          ) : (
            <Play className="h-6 w-6 translate-x-0.5" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={index >= total - 1}
          aria-label="Next page"
          className="flex h-12 w-12 items-center justify-center rounded-full text-background/80 transition-colors hover:bg-background/10 disabled:opacity-30"
        >
          <SkipForward className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}