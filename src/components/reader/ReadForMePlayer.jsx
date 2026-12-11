import React, { useEffect, useState } from "react";
import { Headphones, Loader2, Pause, Play, RotateCcw } from "lucide-react";
import { formatClock, isSameAudio, readForMeSourceNote, trackForPage } from "@/lib/readForMeAudio";

// Read-for-Me beside the page: play, pause and replay the page on screen, with
// how far through it the voice is. A page with its own recording plays that
// recording; any other page is read aloud on demand (server narration for an
// entitled reader, otherwise the device's voice). It drives the reader's own
// narration engine and audio element, so the words still highlight and the
// page still turns itself when its reading ends. The reader mounts it only for
// a book that can be read aloud.
//
// A single row; the reader places it (just under a picture book's spread, in
// the page flow of a long book) so it never covers the text.
export default function ReadForMePlayer({
  audio,
  pageNumber,
  audioRef,
  isPlaying,
  isPaused,
  loading,
  narrationAudioUrl = null,
  onPlayPause,
  onPlayFromStart,
  autoTurn = false,
  className = "",
}) {
  const track = trackForPage(audio, pageNumber);
  const [clock, setClock] = useState({ src: "", time: 0, duration: 0 });

  useEffect(() => {
    const el = audioRef?.current;
    if (!el) return undefined;
    const sync = () =>
      setClock({
        src: el.currentSrc || el.src || "",
        time: el.currentTime || 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
      });
    const events = ["timeupdate", "loadedmetadata", "play", "pause", "ended", "emptied"];
    events.forEach((name) => el.addEventListener(name, sync));
    sync();
    return () => events.forEach((name) => el.removeEventListener(name, sync));
  }, [audioRef]);

  const active = isPlaying || isPaused;
  // The audio element is playing this page (its recording, or the narration
  // generated for it). Device speech has no element, so no clock.
  const onElement =
    active && (isSameAudio(clock.src, track?.url) || isSameAudio(clock.src, narrationAudioUrl));
  const playing = active && !isPaused;
  const duration = onElement && clock.duration ? clock.duration : (track?.durationMs || 0) / 1000;
  const elapsed = onElement ? Math.min(clock.time, duration || clock.time) : 0;
  const pct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;
  const spinning = active && loading && !onElement;
  const showClock = onElement || !!track;

  const source = track
    ? "Recorded narration"
    : audio?.serverVoice
      ? "Read aloud on demand"
      : "This device's voice";
  const status = spinning ? "Loading…" : playing ? "Playing" : isPaused ? "Paused" : "Ready to play";
  const note = `${readForMeSourceNote(audio)}${autoTurn ? " The page turns when its reading ends." : ""}`;

  return (
    <section
      aria-label="Read-for-Me player"
      data-testid="read-for-me-player"
      className={`reader-floatbar flex w-full max-w-md items-center gap-2 rounded-2xl px-3 py-2 ${className}`}
    >
      <button
        type="button"
        onClick={active ? onPlayPause : onPlayFromStart}
        aria-label={playing ? "Pause Read-for-Me" : "Play Read-for-Me"}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary/90"
      >
        {spinning ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : playing ? (
          <Pause className="h-5 w-5" />
        ) : (
          <Play className="h-5 w-5 translate-x-[1px]" />
        )}
      </button>
      <button
        type="button"
        onClick={onPlayFromStart}
        aria-label="Replay this page"
        className="reader-ghost inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
      >
        <RotateCcw className="h-5 w-5" strokeWidth={1.6} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className="truncate text-sm font-bold text-foreground">
            <Headphones className="mr-1 inline h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Read-for-Me
          </p>
          {showClock && (
            <p className="ml-auto shrink-0 text-[11px] tabular-nums text-muted-foreground">
              {formatClock(elapsed)} / {duration > 0 ? formatClock(duration) : "--:--"}
            </p>
          )}
        </div>
        {showClock && (
          <div
            className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-primary/15"
            role="progressbar"
            aria-label="Read-for-Me progress on this page"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
          >
            <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
          </div>
        )}
        <p className="mt-0.5 truncate text-xs font-semibold text-foreground/80" aria-live="polite">
          {status} · {source}
        </p>
        <p className="truncate text-[11px] text-muted-foreground" title={note}>
          {note}
        </p>
      </div>
    </section>
  );
}
