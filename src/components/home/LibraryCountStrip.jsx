import React from "react";
import { Link } from "react-router-dom";
import { BookMarked, BookOpen, Feather, Headphones, Layers, Palette, Printer } from "lucide-react";
import { showCount } from "@/lib/catalogCounts";

// One live total for each distinct catalog concept, in taxonomy order: the whole
// shelf, its stories, the two genre categories, collections, coloring books and
// the printables. Every figure is an exact integer read from the database; a
// genuine zero stays on the strip, and only a figure that has not loaded yet is
// left out.
export default function LibraryCountStrip({ counts = null }) {
  const items = [
    { to: "/books", label: "books", value: showCount(counts?.books), Icon: BookOpen },
    { to: "/books", label: "stories", value: showCount(counts?.stories), Icon: Headphones },
    { to: "/books?format=fiction", label: "fiction", value: showCount(counts?.fiction), Icon: Feather },
    { to: "/books?category=Non-Fiction", label: "non-fiction", value: showCount(counts?.nonFiction), Icon: BookMarked },
    { to: "/books?category=Book%20Collection", label: "collections", value: showCount(counts?.collections), Icon: Layers },
    { to: "/books?category=Coloring%20Book", label: "coloring books", value: showCount(counts?.coloringBooks), Icon: Palette },
    { to: "/free-printables", label: "printables", value: showCount(counts?.printablesLibrary), Icon: Printer },
  ].filter((item) => item.value !== "");

  if (items.length === 0) return null;

  return (
    <ul className="mb-5 flex flex-wrap items-center gap-2">
      {items.map(({ to, label, value, Icon }, index) => (
        <li key={label} className="inline-flex items-center gap-2">
          {index > 0 && <span aria-hidden="true" className="text-muted-foreground">·</span>}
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