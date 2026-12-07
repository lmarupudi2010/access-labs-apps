import React from "react";

// One card per gap, with how many of the books in view are missing it.
export default function GapCounts({ counts, total }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {counts.map((gap) => (
        <div key={gap.key} className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {gap.label}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-foreground">{gap.count}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {gap.count === 0 ? "all filled" : `missing of ${total}`}
          </p>
        </div>
      ))}
    </div>
  );
}