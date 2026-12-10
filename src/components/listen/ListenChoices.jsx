import React from "react";
import { SPEEDS } from "@/lib/readerSpeeds";
import { VOICES } from "@/lib/voices";

// The app's own five narration voices and three paces, offered while listening.
// A pace change is heard at once; a voice change is heard from the page on
// screen, because the narration is asked for in that voice.
export default function ListenChoices({ voice, speed, onVoice, onSpeed }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-8">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-background/50">Pace</p>
        <div className="mt-2 flex gap-1.5">
          {SPEEDS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => onSpeed(option.key)}
              aria-pressed={speed === option.key}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                speed === option.key
                  ? "bg-accent text-accent-foreground"
                  : "bg-background/10 text-background/80 hover:bg-background/20"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label
          htmlFor="listen-voice"
          className="text-[11px] font-bold uppercase tracking-[0.16em] text-background/50"
        >
          Voice
        </label>
        <select
          id="listen-voice"
          value={voice}
          onChange={(event) => onVoice(event.target.value)}
          className="mt-2 block min-h-[44px] w-full rounded-xl border border-background/20 bg-background/10 px-3 text-sm font-semibold text-background sm:w-48"
        >
          {VOICES.map((option) => (
            <option key={option.key} value={option.key} className="text-foreground">
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}