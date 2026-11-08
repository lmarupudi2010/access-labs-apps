import React from "react";

// The named files still to make. Empty means every listing has its preview PDF
// and square thumbnail.
export default function TptFileChecklist({ rows }) {
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        Every printable has a watermarked preview PDF and a square thumbnail.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-bold text-foreground">Files still to make</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold text-foreground">{row.title}</span>
            <span className="text-muted-foreground">— {row.missing.join(", ")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}