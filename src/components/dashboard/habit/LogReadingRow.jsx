import React, { useId, useState } from "react";
import { Loader2, Plus } from "lucide-react";

// A parent logs the minutes their child read today. The quick buttons cover the
// usual short sessions; anything else is typed in. The minutes are added to the
// same per-child, per-day row the reader ticks as pages turn, so the goal ring,
// the streak and the weekly summary all move together.
const QUICK = [5, 10, 15];

export default function LogReadingRow({ saving, onLog }) {
  const inputId = useId();
  const [custom, setCustom] = useState("");

  const add = (minutes) => {
    const value = Math.round(Number(minutes));
    if (!Number.isFinite(value) || value <= 0) return;
    onLog(value);
  };

  const submitCustom = (event) => {
    event.preventDefault();
    add(custom);
    setCustom("");
  };

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Log reading
        </span>

        {QUICK.map((minutes) => (
          <button
            key={minutes}
            type="button"
            disabled={saving}
            onClick={() => add(minutes)}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-bold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {minutes}m
          </button>
        ))}

        <form onSubmit={submitCustom} className="flex items-center gap-1.5">
          <label htmlFor={inputId} className="sr-only">
            Minutes read
          </label>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min="1"
            max="600"
            value={custom}
            disabled={saving}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="min"
            className="h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={saving || !custom}
            className="rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            Add
          </button>
        </form>

        {saving ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Add the minutes your child read today. They count toward their daily goal.
      </p>
    </div>
  );
}