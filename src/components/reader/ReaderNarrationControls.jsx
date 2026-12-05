import React from "react";
import { Repeat, RotateCcw, Volume2, VolumeX } from "lucide-react";
import RecordingPicker from "@/components/reader/RecordingPicker";

// Secondary narration controls inside the floating glass bar: replay, a red
// stop, auto-read, and mute/volume. Replay, auto-read, and volume stay ghost
// icons. The parent's own recordings picker is shown for logged-in readers.
// Voice and speed selection live in the settings slide-over, not here.
export default function ReaderNarrationControls({
  isPlaying,
  isPaused,
  autoRead,
  onReplay,
  onStop,
  onToggleAuto,
  muted,
  volume,
  onToggleMute,
  onVolume,
  hasAudio,
  userId,
  recordings,
  activeRecordingId,
  recordingLoading,
  onSelectRecording,
  onNewRecording,
  // Voice and speed are now adjusted in the settings slide-over; the props are
  // kept on the signature so the parent's narration bundle stays unchanged.
  speed,
  onSpeedChange,
  browserVoices,
  selectedVoiceURI,
  onVoiceChange,
  narrationLoading,
}) {
  return (
    <>
      <button
        type="button"
        onClick={onReplay}
        aria-label="Replay this page"
        className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
      >
        <RotateCcw className="w-5 h-5" strokeWidth={1.5} />
      </button>
      <button
        type="button"
        onClick={onStop}
        disabled={!isPlaying && !isPaused}
        aria-label="Stop narration"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DC2626] text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <span className="h-3.5 w-3.5 rounded-[3px] bg-white" />
      </button>
      <button
        type="button"
        onClick={onToggleAuto}
        aria-pressed={autoRead}
        data-active={autoRead ? "1" : undefined}
        aria-label="Auto-read: turn the page automatically"
        className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
      >
        <Repeat className="w-5 h-5" strokeWidth={1.5} />
      </button>
      {hasAudio && (
        <>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
            className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
          >
            {muted ? (
              <VolumeX className="w-5 h-5" strokeWidth={1.5} />
            ) : (
              <Volume2 className="w-5 h-5" strokeWidth={1.5} />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolume(Number(e.target.value))}
            aria-label="Volume"
            className="reader-volume w-16"
          />
        </>
      )}
      {userId && (
        <RecordingPicker
          recordings={recordings}
          activeRecordingId={activeRecordingId}
          loading={recordingLoading}
          onSelect={onSelectRecording}
          onNew={onNewRecording}
        />
      )}
    </>
  );
}