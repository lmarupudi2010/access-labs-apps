import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, BookMarked, Palette } from "lucide-react";
import { showCount } from "@/lib/catalogCounts";

// A compact, honest count of what the library holds — story books, coloring
// books and digital editions. Every figure comes from the shared catalogue
// counts, so nothing here is typed, estimated or rounded; a count that has not
// loaded yet shows nothing rather than a false zero.
export default function LibraryCountStrip({ storyCount = null, coloringCount = null, digitalCount = null }) {
  const items = [
    { to: "/books", label: "Story books", value: showCount(storyCount), Icon: BookOpen },
    { to: "/books?category=Coloring%20Book", label: "Coloring books", value: showCount(coloringCount), Icon: Palette },
    { to: "/catalog/digital", label: "Digital books", value: showCount(digitalCount), Icon: BookMarked },
  ].filter((item) => item.value);

  if (items.length === 0) return null;

  return (
    <ul className="mb-5 flex flex-wrap items-center gap-2">
      {items.map(({ to, label, value, Icon }) => (
        <li key={label}>
          <Link
            to={to}
            className="inline-flex items-center gap-2 rounded-full bg-card border border-border px-3.5 py-1.5 text-sm text-foreground soft-shadow hover:border-primary/40 transition-colors"
          >
            <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
            <span className="font-extrabold">{value}</span>
            <span className="text-muted-foreground">{label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}