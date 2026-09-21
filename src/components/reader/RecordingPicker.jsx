import React from "react";
import { Mic, Loader2 } from "lucide-react";

// Voice-picker add-on for the "Record your own voice" premium perk. Renders a
// small control that lists the user's private recordings for the current book
// (plus a "Record new" action). Selecting a recording switches the reader into
// recording mode (parent narration replaces TTS); selecting "Default" returns
// to normal narration. Shown only for logged-in (entitled) readers.
export default function RecordingPicker({
  recordings,
  activeRecordingId,
  loading,
  onSelect,
  onNew,
}) {
  if (!recordings) return null;
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs font-semibold text-muted-foreground">My voice</span>
      <select
        value={activeRecordingId || ""}
        onChange={(e) => onSelect(e.target.value)}
        aria-label="Your recorded narrations"
        className="h-9 rounded-lg bg-muted px-2 text-sm font-semibold text-foreground border-0 focus:outline-none focus:ring-2 focus:ring-primary max-w-[170px]"
      >
        <option value="">Default narration</option>
        {recordings.map((r) => (
          <option key={r.id} value={r.id}>
            {r.voice_label} — {r.title}
          </option>
        ))}
      </select>
      {loading && (
        <span className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      )}
      <button
        type="button"
        onClick={onNew}
        aria-label="Record your own narration"
        title="Record your own narration"
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-accent/15 text-accent-foreground font-semibold text-sm hover:bg-accent/25 transition-colors"
      >
        <Mic className="w-4 h-4" /> Record
      </button>
    </div>
  );
}