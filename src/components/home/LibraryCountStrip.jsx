import React from "react";
import { Link } from "react-router-dom";
import { BookMarked, BookOpen, Headphones, Layers, Palette, Printer, Sparkles } from "lucide-react";
import { showCount } from "@/lib/catalogCounts";
import { BOOK_TYPE } from "@/lib/bookType";

// One live total for each library view, in taxonomy order: the whole shelf, the
// stories, non-fiction, collections, the coloring-and-activity shelf and the
// printables. Every figure is counted by the book's own bookType, the same way
// the page its chip opens counts it; a genuine zero stays on the strip, and only
// a figure that has not loaded yet is left out.
export default function LibraryCountStrip({ counts = null }) {
  const types = counts?.types || null;
  const typeTotal = (...names) =>
    types ? names.reduce((total, name) => total + (Number(types[name]) || 0), 0) : null;

  const items = [
    { to: "/books", label: "books", value: showCount(counts?.books), Icon: BookOpen },
    { to: "/books?format=fiction", label: "stories", value: showCount(counts?.stories), Icon: Sparkles },
    {
      to: `/books?category=${encodeURIComponent(BOOK_TYPE.NON_FICTION)}`,
      label: "non-fiction",
      value: showCount(counts?.nonFiction),
      Icon: BookMarked,
    },
    {
      to: `/books?category=${encodeURIComponent(BOOK_TYPE.BUNDLE)}`,
      label: "collections",
      value: showCount(counts?.collections),
      Icon: Layers,
    },
    {
      // Coloring books and activity workbooks are one shelf, listed together.
      to: `/books?category=${encodeURIComponent(BOOK_TYPE.COLORING)}&category=${encodeURIComponent(BOOK_TYPE.ACTIVITY)}`,
      label: "coloring & activity books",
      value: showCount(counts?.coloringBooks ?? typeTotal(BOOK_TYPE.COLORING, BOOK_TYPE.ACTIVITY)),
      Icon: Palette,
    },
    { to: "/free-printables", label: "printables", value: showCount(counts?.printables), Icon: Printer },
    {
      // How many published books really have a Read for Me edition of their own
      // — a separate figure from the story total, which is not a read-along count.
      to: "/read-along-library",
      label: "Read for Me editions",
      value: showCount(counts?.readAlongEditions),
      Icon: Headphones,
    },
  ].filter((item) => item.value !== "");

  if (items.length === 0) return null;

  return (
    <ul className="mb-5 flex flex-wrap items-center gap-2">
      {items.map(({ to, label, value, Icon }, index) => (
        <li key={label} className="inline-flex items-center gap-2">
          {index > 0 && <span aria-hidden="true" className="text-muted-foreground">·</span>}
          <Link
            to={to}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-card border border-border px-3.5 py-1.5 text-sm text-foreground soft-shadow hover:border-primary/40 transition-colors"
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