import React, { useState } from "react";
import { Printer, Star, Loader2 } from "lucide-react";
import { downloadColoringTracker } from "@/lib/coloringTrackerPdf";

// The free printable coloring tracker, offered beside the coloring books: a
// sheet where a child colors a star for every book they finish.
export default function ColoringTrackerCard() {
  const [busy, setBusy] = useState(false);

  const handleDownload = () => {
    if (busy) return;
    setBusy(true);
    try {
      downloadColoringTracker();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 soft-shadow sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-accent/25 p-2 text-accent-foreground">
          <Star className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-bold text-foreground">My Coloring Tracker</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            A free printable sheet where your child colors in a star for every coloring book they finish.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleDownload}
        disabled={busy}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Printer className="h-4 w-4" aria-hidden="true" />
        )}
        {busy ? "Preparing…" : "Download the tracker (PDF)"}
      </button>
    </div>
  );
}