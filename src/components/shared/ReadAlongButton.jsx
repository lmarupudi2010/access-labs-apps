import React from "react";
import { Link } from "react-router-dom";
import { Sparkles, ExternalLink, Headphones } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// A "Read Along" action for a book. When the book has an illustrated readAlongUrl
// (5 books), it opens that external edition in a new tab; otherwise it links to
// the in-app read-along reader for the book — so every book has a working action.
export default function ReadAlongButton({ bookId, readAlongUrl, compact = false }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors";
  const size = compact
    ? "w-full px-4 py-2 text-sm bg-accent/15 text-accent-foreground hover:bg-accent/25 border border-accent/30"
    : "px-5 py-3 bg-accent text-accent-foreground hover:bg-accent/90 soft-shadow";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";

  if (hasText(readAlongUrl)) {
    return (
      <a href={readAlongUrl} target="_blank" rel="noopener noreferrer" className={`${base} ${size}`}>
        <Sparkles className={icon} />
        Read Along — Illustrated
        <ExternalLink className="w-4 h-4 opacity-70" />
      </a>
    );
  }
  return (
    <Link to={`/read-along/${bookId}`} className={`${base} ${size}`}>
      <Headphones className={icon} />
      Read Along
    </Link>
  );
}