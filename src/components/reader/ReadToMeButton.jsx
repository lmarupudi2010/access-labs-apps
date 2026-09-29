import React from "react";
import { Play, Pause } from "lucide-react";

// The one READ TO ME control. The label lives here so every entry point that
// starts narration uses the exact same wording (never "Read Aloud" or
// "Narration"). While audio is playing the button reads PAUSE.
export const READ_TO_ME_LABEL = "READ TO ME";

export default function ReadToMeButton({
  onClick,
  isPlaying = false,
  isPaused = false,
  loading = false,
  disabled = false,
  className = "",
}) {
  const label = isPlaying ? "PAUSE" : READ_TO_ME_LABEL;
  const ariaLabel = isPlaying
    ? "Pause reading this page"
    : isPaused
      ? "Resume reading this page"
      : "Read this page to me";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={isPlaying}
      className={`inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-primary text-primary-foreground font-extrabold tracking-wide text-sm md:text-base hover:bg-primary/90 transition-colors soft-shadow disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
      {label}
      {loading && (
        <span className="w-4 h-4 border-2 border-primary-foreground/40 border-t-primary-foreground rounded-full animate-spin" />
      )}
    </button>
  );
}