import React from "react";
import { GOAL_CHOICES } from "@/lib/habitLoop";

// The daily target, chosen by the parent. Short sessions count, so the smallest
// option is a real goal, not a failure.
export default function GoalChooser({ value, saving, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
        Daily goal
      </span>
      <div className="flex rounded-xl border border-border bg-card p-0.5">
        {GOAL_CHOICES.map((minutes) => {
          const active = Number(value) === minutes;
          return (
            <button
              key={minutes}
              type="button"
              disabled={saving}
              aria-pressed={active}
              onClick={() => onChange(minutes)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {minutes}m
            </button>
          );
        })}
      </div>
    </div>
  );
}