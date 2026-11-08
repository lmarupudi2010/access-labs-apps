import React from "react";

// The five counts the admin asked for, plus how many listings are ready.
export default function TptSummaryCards({ counts, total }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="text-2xl font-extrabold text-foreground">{total}</div>
        <div className="text-xs text-muted-foreground">Listings in the export</div>
      </div>
      {counts.map(({ key, label, count }) => (
        <div key={key} className="rounded-2xl border border-border bg-card p-4">
          <div className={`text-2xl font-extrabold ${count ? "text-coral" : "text-foreground"}`}>
            {count}
          </div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      ))}
    </div>
  );
}