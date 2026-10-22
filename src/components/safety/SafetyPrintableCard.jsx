import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText, Pencil } from "lucide-react";
import { Image } from "@/components/ui/image";
import { ageLabel, formatLabel, audienceLabel } from "@/lib/safetyPrintables";

// Grid card for a safety printable: preview, age badge, format badge and a
// Fillable tag when the sheet is completed in the browser. Downloads live on
// the printable's own page so the grid never links to a missing file.
export default function SafetyPrintableCard({ item }) {
  return (
    <Link
      to={`/safety-printables/${item.slug}`}
      className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300"
    >
      <div className="relative h-44 overflow-hidden bg-muted">
        {item.preview_image ? (
          <Image
            src={item.preview_image}
            alt={`${item.title} preview`}
            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5 text-primary">
            <FileText className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
          {ageLabel(item)}
        </span>
        {item.is_fillable && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-coral text-coral-foreground">
            <Pencil className="w-3 h-3" /> Fillable
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col flex-1">
        {item.category && (
          <span className="text-[11px] font-bold uppercase tracking-wide text-primary/80">
            {item.category}
          </span>
        )}
        <h3 className="mt-1.5 text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        {item.description && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">{item.description}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground">
            {formatLabel(item.format)}
          </span>
          {item.audience && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground">
              For {audienceLabel(item.audience).toLowerCase()}s
            </span>
          )}
          {item.is_weekly_free && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-coral/10 text-coral">
              This week's free
            </span>
          )}
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-accent transition-colors">
          View &amp; print <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </span>
      </div>
    </Link>
  );
}