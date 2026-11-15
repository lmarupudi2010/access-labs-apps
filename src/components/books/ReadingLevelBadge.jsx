import React from "react";
import { Gauge } from "lucide-react";
import { clampLevel, levelBadgeText, levelLabel } from "@/lib/readingLevels";
import { isColoringBook } from "@/lib/coloringBooks";

// A book's reading level, said the way a parent reads it. A book's level is
// shown only when its record says where the level came from, and an estimated
// level says so in the badge. A child's own placed level (passed as `level`
// with no book) is a placement, not an estimate, and carries no marker.
export default function ReadingLevelBadge({ book, level, onCover = false, className = "" }) {
  // A coloring or activity book is a printable to colour in, not a story to read,
  // so it carries no reading level at all.
  if (book && isColoringBook(book)) return null;
  const value = clampLevel(level ?? book?.reading_level);
  if (!value) return null;
  if (book && !book.level_source) return null;
  const estimated = book?.level_source === "estimated";

  const tone = onCover
    ? "bg-card/90 text-foreground backdrop-blur border border-border/60"
    : "bg-primary/10 text-primary border border-primary/15";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone} ${className}`}
      title={
        estimated
          ? `Reading level: ${levelLabel(value)} — estimated from this book's own text`
          : `Reading level: ${levelLabel(value)}`
      }
    >
      <Gauge className="h-3 w-3" aria-hidden="true" />
      {levelBadgeText(value)}
      {estimated && (
        <span className="text-[9px] font-semibold uppercase tracking-wide opacity-70">estimated</span>
      )}
    </span>
  );
}