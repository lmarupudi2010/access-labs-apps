import React from "react";
import { Award, BookOpen, Crown, Library, Lock, Sparkles } from "lucide-react";

const ICONS = { Sparkles, BookOpen, Library, Crown };

// Badges already earned, then the next one within reach with its real progress.
// Never a badge the child has not actually earned.
export default function HabitBadgeShelf({ earned, nextRule, finishedCount, toGo, nextPct }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h4 className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
        Badges
      </h4>

      {earned.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {earned.map((badge) => (
            <li
              key={badge.key}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent/20 px-3 py-1.5 text-xs font-bold text-accent-foreground"
            >
              <Award className="w-3.5 h-3.5" />
              {badge.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          The first badge arrives with the first story finished.
        </p>
      )}

      {nextRule ? (
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-dashed border-border bg-background/60 p-3">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            {React.createElement(ICONS[nextRule.icon] || Lock, { className: "w-4 h-4" })}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-foreground">
              Next: {nextRule.label}
              <span className="ml-1.5 font-semibold text-muted-foreground">
                {toGo === 1 ? "1 to go" : `${toGo} to go`}
              </span>
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-accent" style={{ width: `${nextPct}%` }} />
            </div>
          </div>
          <span className="text-xs font-bold text-muted-foreground">
            {Math.min(finishedCount, nextRule.threshold)}/{nextRule.threshold}
          </span>
        </div>
      ) : (
        <p className="mt-3 text-sm font-semibold text-primary">Every milestone badge earned.</p>
      )}
    </div>
  );
}