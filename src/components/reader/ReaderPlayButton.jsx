import React from "react";
import { Play, Pause } from "lucide-react";

// The reader's primary narration toggle, sitting in the bottom control bar
// between the page-turn buttons and the replay control. While the page is being
// narrated it reads Pause; paused it reads Play; stopped it invites a read.
export default function ReaderPlayButton({
  onClick,
  isPlaying = false,
  isPaused = false,
  loading = false,
}) {
  const label = isPlaying ? "Pause" : isPaused ? "Play" : "READ TO ME";
  const ariaLabel = isPlaying
    ? "Pause narration"
    : isPaused
      ? "Resume narration"
      : "Read this page to me";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-label={ariaLabel}
      aria-pressed={isPlaying}
      className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-primary text-primary-foreground font-extrabold tracking-wide text-sm md:text-base hover:bg-primary/90 transition-colors soft-shadow disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
      {label}
      {loading && (
        <span className="w-4 h-4 border-2 border-primary-foreground/40 border-t-primary-foreground rounded-full animate-spin" />
      )}
    </button>
  );
}