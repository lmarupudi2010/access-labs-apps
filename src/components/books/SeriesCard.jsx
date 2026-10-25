import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Layers } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

// One series card — shared by the home strip and the all-series page. It opens
// the series' own page, where its books sit in reading order.
export default function SeriesCard({ series, publishedCount }) {
  const to = `/series/${series.slug || series.id}`;

  return (
    <Link
      to={to}
      className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300"
    >
      <div className="h-40 bg-muted overflow-hidden">
        {hasText(series.cover_image) ? (
          <Image
            src={series.cover_image}
            alt={`${series.name} preview`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-primary bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5">
            <Layers className="w-9 h-9" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{series.name}</h3>
        {hasText(series.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{series.description}</p>
        )}
        {Number.isFinite(publishedCount) && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <BookOpen className="w-3.5 h-3.5" />
            {publishedCount} {publishedCount === 1 ? "book" : "books"}
          </p>
        )}
      </div>
    </Link>
  );
}