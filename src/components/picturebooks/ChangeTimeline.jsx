import React from "react";
import { formatWhen, shortValue } from "@/lib/pictureBooks";

// The history of one title: when, who, which field, and what it was before.
export default function ChangeTimeline({ changes }) {
  const rows = Array.isArray(changes) ? changes : [];

  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
        No edits have been recorded yet. Every change to Version 2 appears here.
      </p>
    );
  }

  return (
    <ol className="relative ml-2 space-y-5 border-l border-border pl-5">
      {rows.map((change) => (
        <li key={change.id} className="relative">
          <span className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
          <div className="rounded-xl border border-border bg-card p-3.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-sm font-bold text-foreground">{change.field}</span>
              <span className="text-xs text-muted-foreground">{formatWhen(change.changed_at)}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {change.editor_email || "Unknown editor"}
              {change.version_number ? ` · Version ${change.version_number}` : ""}
            </p>
            <p className="mt-2 break-all text-sm text-foreground/80">
              <span className="text-muted-foreground line-through">{shortValue(change.old_value)}</span>
              <span className="mx-1.5 text-muted-foreground">→</span>
              <span className="font-semibold">{shortValue(change.new_value)}</span>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}