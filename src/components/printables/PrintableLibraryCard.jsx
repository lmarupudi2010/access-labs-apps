import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText, Palette } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";

// One tile of the parents' printables shelf, drawn the same for both kinds: the
// sheet or cover mounted on warm parchment, its category tag in the corner, the
// title and a short line under it. A safety sheet opens its own page; a coloring
// book opens the book's page.
export default function PrintableLibraryCard({ entry }) {
  const isColoring = entry.kind === "coloring";
  const Icon = isColoring ? Palette : FileText;

  return (
    <Link
      to={entry.href}
      className="printable-card group"
      aria-label={isColoring ? `Open ${entry.title}` : `View and print ${entry.title}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-background">
        <RecordImage
          record={entry.record}
          title={entry.title}
          icon={Icon}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute left-2.5 top-2.5 max-w-[70%] truncate rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold text-primary backdrop-blur">
          {entry.category}
        </span>
        {isColoring ? (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground">
            <Palette className="h-3 w-3" /> Coloring
          </span>
        ) : entry.record.is_fillable ? (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-coral px-2.5 py-1 text-[11px] font-bold text-coral-foreground">
            Fillable
          </span>
        ) : null}
      </div>

      <div className="relative flex flex-1 flex-col px-1.5 pb-1.5 pt-3">
        <span className="printable-meta">{entry.meta}</span>
        <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-foreground">
          {entry.title}
        </h3>
        {entry.blurb && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {entry.blurb}
          </p>
        )}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary">
          {isColoring ? "See the coloring book" : "View & print"}
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}