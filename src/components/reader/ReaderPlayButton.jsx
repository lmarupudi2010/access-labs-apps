import React from "react";
import { Play, Pause } from "lucide-react";

// The reader's primary narration toggle: a circular button with a thin antique
// gold progress ring around it showing reading progress. While the page is
// being narrated it reads Pause; paused it reads Play; stopped it invites a
// read. The ring fills clockwise with the page-position progress.
export default function ReaderPlayButton({
  onClick,
  isPlaying = false,
  isPaused = false,
  loading = false,
  progressPct = 0,
}) {
  const ariaLabel = isPlaying
    ? "Pause narration"
    : isPaused
      ? "Resume narration"
      : "Read this page to me";
  const r = 26;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, progressPct || 0));
  const offset = circ * (1 - pct / 100);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-label={ariaLabel}
      aria-pressed={isPlaying}
      className="relative inline-flex items-center justify-center w-14 h-14 rounded-full transition-transform hover:scale-105 disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(176,138,62,0.20)" strokeWidth="2" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#B08A3E"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 320ms ease" }}
        />
      </svg>
      <span className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary text-primary-foreground shadow-sm">
        {loading ? (
          <span className="w-4 h-4 border-2 border-primary-foreground/40 border-t-primary-foreground rounded-full animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-4 h-4" strokeWidth={2} fill="currentColor" />
        ) : (
          <Play className="w-4 h-4 ml-0.5" strokeWidth={2} fill="currentColor" />
        )}
      </span>
    </button>
  );
}