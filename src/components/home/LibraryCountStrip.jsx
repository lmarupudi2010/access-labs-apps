import React from "react";
import { Link } from "react-router-dom";
import { BookMarked, BookOpen, Feather, Layers, Palette, Printer, Sparkles } from "lucide-react";
import { showCount } from "@/lib/catalogCounts";

// The children's stories: the three categories the story shelf files them under.
const STORY_CATEGORIES = ["Picture Book", "Chapter Book", "Anthology"];

// One live total for each library view, in taxonomy order: the whole shelf, the
// children's stories, fiction novels, non-fiction, collections, coloring books
// and the printables. Each figure is the number the page its chip opens shows,
// counted from the category the books themselves carry; a genuine zero stays on
// the strip, and only a figure that has not loaded yet is left out.
export default function LibraryCountStrip({ counts = null }) {
  // Category totals come straight from the published Book records, so a tile
  // counts only the category it names — never "everything that is not
  // non-fiction" — and a book added today moves it.
  const categories = counts?.categories || null;
  const categoryTotal = (...names) =>
    categories ? names.reduce((total, name) => total + (Number(categories[name]) || 0), 0) : null;
  const storiesQuery = STORY_CATEGORIES.map((name) => `category=${encodeURIComponent(name)}`).join("&");

  const items = [
    { to: "/books", label: "books", value: showCount(counts?.books), Icon: BookOpen },
    { to: `/books?${storiesQuery}`, label: "stories", value: showCount(categoryTotal(...STORY_CATEGORIES)), Icon: Sparkles },
    { to: "/books?category=Fiction", label: "fiction", value: showCount(categoryTotal("Fiction")), Icon: Feather },
    { to: "/books?category=Non-Fiction", label: "non-fiction", value: showCount(categoryTotal("Non-Fiction")), Icon: BookMarked },
    { to: "/books?category=Book%20Collection", label: "collections", value: showCount(counts?.collections), Icon: Layers },
    { to: "/books?category=Coloring%20Book", label: "coloring books", value: showCount(counts?.coloringBooks), Icon: Palette },
    { to: "/free-printables", label: "printables", value: showCount(counts?.printables), Icon: Printer },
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