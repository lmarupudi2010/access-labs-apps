import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText, Pencil } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { ageLabel, formatLabel, audienceLabel } from "@/lib/safetyPrintables";

// One tile of the safety printables gallery: the sheet mounted on warm paper,
// the same parchment as the affirmation cards and the free printables gallery.
// The whole card opens the printable's own page, where the full-size sheet and
// its download sit.
export default function SafetyPrintableCard({ item }) {
  const downloads = Number(item.download_count || 0);

  return (
    <Link
      to={`/safety-printables/${item.slug}`}
      className="printable-card group"
      aria-label={`View ${item.title}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-background">
        <RecordImage
          record={item}
          title={item.title}
          icon={FileText}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {item.category && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold text-primary backdrop-blur">
            {item.category}
          </span>
        )}
        {item.is_fillable && (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-coral px-2.5 py-1 text-[11px] font-bold text-coral-foreground">
            <Pencil className="h-3 w-3" /> Fillable
          </span>
        )}
        {item.is_weekly_free && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-coral px-2.5 py-1 text-[11px] font-bold text-coral-foreground">
            This week&rsquo;s free
          </span>
        )}
      </div>

      <div className="relative flex flex-1 flex-col px-1.5 pb-1.5 pt-3">
        <span className="printable-meta">{ageLabel(item)}</span>
        <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-foreground">
          {item.title}
        </h3>
        {item.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        )}
        <span className="printable-meta mt-2.5">
          {formatLabel(item.format)}
          {item.audience ? ` · For ${audienceLabel(item.audience).toLowerCase()}s` : ""}
          {downloads > 0 ? ` · ${downloads} download${downloads === 1 ? "" : "s"}` : ""}
        </span>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary">
          View &amp; print
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}