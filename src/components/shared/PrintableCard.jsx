import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText, Pencil } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { isFillable } from "@/lib/printableFill";
import { categoryLabel } from "@/lib/categoryLabels";

// Catalogue card for a free printable. The card body opens the detail page;
// sheets that have a fill template also offer "Fill online" beneath it, which
// takes the family to the sheet they can complete and save to their profile.
export default function PrintableCard({ item }) {
  return (
    <div className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={`/Catalog/Printables/${item.id}`} className="flex flex-col flex-1 min-h-0">
        <div className="relative h-40 overflow-hidden">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={`${item.title} preview`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-accent/15 via-primary/10 to-accent/10 text-primary">
              <FileText className="w-10 h-10" strokeWidth={1.5} />
            </div>
          )}
          {hasText(item.category) && (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
              {categoryLabel(item.category)}
            </span>
          )}
        </div>
        <div className="p-5 flex flex-col flex-1">
          <h3 className="text-lg font-bold text-foreground leading-tight">{item.title}</h3>
          {hasText(item.description) && (
            <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
          )}
          {hasText(item.ageRange) && (
            <p className="mt-2 text-xs text-muted-foreground">Ages: {item.ageRange}</p>
          )}
          {item.is_weekly_free && (
            <span className="mt-3 inline-block self-start px-2.5 py-1 rounded-full text-[11px] font-bold bg-coral/10 text-coral">
              This week's free printable
            </span>
          )}
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-accent transition-colors">
            View Details <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </Link>
      {isFillable(item) && (
        <div className="px-5 pb-5">
          <Link
            to={`/fill-printable/${item.id}?kind=printable`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary text-sm font-semibold hover:bg-primary/10 transition-colors"
          >
            <Pencil className="w-4 h-4" /> Fill online
          </Link>
        </div>
      )}
    </div>
  );
}