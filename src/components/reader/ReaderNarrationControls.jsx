import React from "react";
import { Repeat, RotateCcw, Volume2, VolumeX } from "lucide-react";
import RecordingPicker from "@/components/reader/RecordingPicker";
import { SPEEDS } from "@/lib/readerSpeeds";

// Narration controls inside the reader footer: replay/stop, auto-read, pace,
// browser voice, the parent's own recordings, and mute/volume.
export default function ReaderNarrationControls({
  isPlaying,
  isPaused,
  autoRead,
  onReplay,
  onStop,
  onToggleAuto,
  speed,
  onSpeedChange,
  browserVoices,
  selectedVoiceURI,
  onVoiceChange,
  narrationLoading,
  userId,
  recordings,
  activeRecordingId,
  recordingLoading,
  onSelectRecording,
  onNewRecording,
  hasAudio,
  muted,
  volume,
  onToggleMute,
  onVolume,
}) {
  return (
    <>
      <button
        type="button"
        onClick={onReplay}
        aria-label="Replay this page"
        className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
      >
        <RotateCcw className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={onStop}
        disabled={!isPlaying && !isPaused}
        aria-label="Stop narration"
        className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span className="w-4 h-4 rounded-sm bg-current" />
      </button>
      <button
        type="button"
        onClick={onToggleAuto}
        aria-pressed={autoRead}
        aria-label="Auto-read: turn the page automatically"
        className={`inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl font-semibold text-sm transition-colors ${
          autoRead ? "bg-accent text-accent-foreground" : "bg-muted text-foreground hover:bg-muted/70"
        }`}
      >
        <Repeat className="w-4 h-4" /> Auto
      </button>
      <select
        value={speed}
        onChange={(e) => onSpeedChange(e.target.value)}
        aria-label="Reading speed"
        className="h-11 px-2 rounded-xl bg-muted text-foreground text-sm font-semibold border-0 cursor-pointer hover:bg-muted/70 transition-colors"
      >
        {SPEEDS.map((s) => (
          <option key={s.key} value={s.key}>{s.label}</option>
        ))}
      </select>
      {browserVoices.length > 0 && (
        <select
          value={selectedVoiceURI}
          onChange={(e) => onVoiceChange(e.target.value)}
          aria-label="Narration voice"
          className="h-11 px-2 rounded-xl bg-muted text-foreground text-sm font-semibold border-0 cursor-pointer hover:bg-muted/70 transition-colors max-w-[140px] truncate"
        >
          {browserVoices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>
          ))}
        </select>
      )}
      {narrationLoading && (
        <span className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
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
      {hasAudio && (
        <>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolume(Number(e.target.value))}
            aria-label="Volume"
            className="w-20 accent-primary"
          />
        </>
      )}
    </>
  );
}