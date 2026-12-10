import React from "react";
import { Moon, Volume2 } from "lucide-react";

// The sleep timer: 15, 30 or 45 minutes, then Off. Narration fades out over its
// last seconds and stops, so a listener can fall asleep to it.
export default function ListenSleep({ sleepMinutes, remainingMs, onSleep, volume, onVolume }) {
  const options = [15, 30, 45];
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
      <div>
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-background/50">
          <Moon className="h-3.5 w-3.5" /> Sleep timer
        </p>
        <div className="mt-2 flex gap-1.5">
          {options.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => onSleep(sleepMinutes === minutes ? null : minutes)}
              aria-pressed={sleepMinutes === minutes}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                sleepMinutes === minutes
                  ? "bg-accent text-accent-foreground"
                  : "bg-background/10 text-background/80 hover:bg-background/20"
              }`}
            >
              {minutes} min
            </button>
          ))}
          <button
            type="button"
            onClick={() => onSleep(null)}
            aria-pressed={!sleepMinutes}
            className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
              !sleepMinutes
                ? "bg-background/25 text-background"
                : "bg-background/10 text-background/70 hover:bg-background/20"
            }`}
          >
            Off
          </button>
        </div>
        {sleepMinutes && remainingMs > 0 ? (
          <p className="mt-1.5 text-xs text-background/55" aria-live="polite">
            Stopping in {Math.ceil(remainingMs / 60000)} min
          </p>
        ) : null}
      </div>
      <div>
        <label
          htmlFor="listen-volume"
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-background/50"
        >
          <Volume2 className="h-3.5 w-3.5" /> Volume
        </label>
        <input
          id="listen-volume"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(event) => onVolume(Number(event.target.value))}
          className="mt-2 block w-full accent-accent sm:w-40"
        />
      </div>
    </div>
  );
}