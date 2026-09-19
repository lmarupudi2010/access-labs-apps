import React from "react";
import { Sparkles, ExternalLink } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// A prominent link to a book's illustrated read-along edition, shown only when
// the book has a readAlongUrl.
export default function ReadAlongButton({ readAlongUrl }) {
  if (!hasText(readAlongUrl)) return null;
  return (
    <a
      href={readAlongUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 transition-colors soft-shadow"
    >
      <Sparkles className="w-5 h-5" />
      Read Along — Illustrated Edition
      <ExternalLink className="w-4 h-4 opacity-70" />
    </a>
  );
}