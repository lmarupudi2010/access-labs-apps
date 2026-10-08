import React from "react";
import { Mic } from "lucide-react";

// Voice-picker add-on for the "Record your own voice" premium perk. Renders a
// compact control that lists the user's private recordings for the current book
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
      <select
        value={activeRecordingId || ""}
        onChange={(e) => onSelect(e.target.value)}
        aria-label="Your recorded narrations"
        className="h-9 rounded-full bg-white/5 border border-[#C9A24B]/20 text-[#E9E4D8] px-3 text-xs font-semibold focus:outline-none max-w-[150px]"
      >
        <option value="" className="bg-[#1C1A17]">Default narration</option>
        {recordings.map((r) => (
          <option key={r.id} value={r.id} className="bg-[#1C1A17]">
            {r.voice_label} — {r.title}
          </option>
        ))}
      </select>
      {loading && (
        <span className="w-4 h-4 border-2 border-[#C9A24B]/30 border-t-[#C9A24B] rounded-full animate-spin" />
      )}
      <button
        type="button"
        onClick={onNew}
        aria-label="Record your own narration"
        title="Record your own narration"
        className="reader-ghost w-9 h-9 rounded-full inline-flex items-center justify-center"
      >
        <Mic className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}