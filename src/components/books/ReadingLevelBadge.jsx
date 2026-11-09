import React from "react";
import { Gauge } from "lucide-react";
import { clampLevel, levelBadgeText, levelLabel } from "@/lib/readingLevels";

// A book's reading level, said the way a parent reads it. Renders nothing for a
// book that has no level yet, so no card shows an empty or invented level.
export default function ReadingLevelBadge({ book, level, onCover = false, className = "" }) {
  const value = clampLevel(level ?? book?.reading_level);
  if (!value) return null;

  const tone = onCover
    ? "bg-card/90 text-foreground backdrop-blur border border-border/60"
    : "bg-primary/10 text-primary border border-primary/15";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone} ${className}`}
      title={`Reading level: ${levelLabel(value)}`}
    >
      <Gauge className="h-3 w-3" aria-hidden="true" />
      {levelBadgeText(value)}
    </span>
  );
}