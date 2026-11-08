import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Download } from "lucide-react";

// The free starter lines a band gets: one free read-along story and one free
// printable. Admin-only note when a band has no free read-along yet.
export default function StarterList({ starters, band, adminNote }) {
  const rows = (starters || []).filter((s) => !band || s.band === band);
  if (rows.length === 0) return null;

  return (
    <ul className="mt-4 space-y-2 text-sm">
      {rows.map((starter) => (
        <li key={starter.band} className="rounded-xl border border-border bg-background/70 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{starter.label}</p>
          <div className="mt-1 flex flex-col gap-1 text-foreground/85">
            {starter.book ? (
              <Link to={starter.book.path} className="inline-flex items-center gap-1.5 font-semibold hover:text-primary">
                <BookOpen className="h-3.5 w-3.5 text-primary" /> {starter.book.title} (free read-along)
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" /> Read-along for this band is being chosen.
                {adminNote}
              </span>
            )}
            {starter.printable ? (
              starter.printable.url ? (
                <a
                  href={starter.printable.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-primary"
                >
                  <Download className="h-3.5 w-3.5 text-primary" /> {starter.printable.title} (PDF)
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Download className="h-3.5 w-3.5 text-primary" /> {starter.printable.title}
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Download className="h-3.5 w-3.5" /> Printable for this band is being chosen.
                {adminNote}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}