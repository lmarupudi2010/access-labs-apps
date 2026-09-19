import React from "react";
import { Link } from "react-router-dom";
import { Tag } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

export default function TagChips({ themes, catalogRoute }) {
  const tags = String(themes || "")
    .split(",")
    .map((t) => t.trim())
    .filter(hasText);
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag className="w-4 h-4 text-muted-foreground" strokeWidth={1.8} />
      {tags.map((t) => (
        <Link
          key={t}
          to={`${catalogRoute}?theme=${encodeURIComponent(t)}`}
          className="px-3 py-1 rounded-full text-xs font-semibold bg-secondary text-secondary-foreground border border-border hover:border-primary/50 hover:text-primary transition-colors"
        >
          {t}
        </Link>
      ))}
    </div>
  );
}