import React from "react";
import { Link } from "react-router-dom";
import { Headphones } from "lucide-react";

// A "Read Along" action for a book. Always opens the in-app read-along reader,
// which renders the per-story HTML reader when present and falls back to the
// page-by-page mode otherwise.
export default function ReadAlongButton({ bookId, compact = false }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors";
  const size = compact
    ? "w-full px-4 py-2 text-sm bg-accent/15 text-accent-foreground hover:bg-accent/25 border border-accent/30"
    : "px-5 py-3 bg-accent text-accent-foreground hover:bg-accent/90 soft-shadow";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";
  return (
    <Link to={`/read-along/${bookId}`} className={`${base} ${size}`}>
      <Headphones className={icon} />
      Read Along
    </Link>
  );
}