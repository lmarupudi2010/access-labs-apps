import React from "react";
import { stageForBook } from "@/lib/levelBands";

// A book's reading stage at a glance: Easy, Growing or Confident. Worked out
// from the book's age band, so a card carries a stage whenever the record says
// how old the reader is. Nothing is shown when the book says neither.
const TONE = {
  Easy: "bg-secondary text-secondary-foreground border-primary/15",
  Growing: "bg-primary/10 text-primary border-primary/25",
  Confident: "bg-accent/15 text-accent-foreground border-accent/30",
};

export default function StageBadge({ book, className = "" }) {
  const stage = stageForBook(book);
  if (!stage) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${TONE[stage]} ${className}`}
      title={`${stage} reading stage`}
    >
      {stage}
    </span>
  );
}