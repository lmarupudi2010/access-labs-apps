import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Layers } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { hasText } from "@/lib/homeUtils";
import { seriesCountLabel } from "@/lib/catalogCounts";
import { seriesAgeLabel } from "@/lib/seriesCatalog";

// One series card — shared by the home strip and the all-series page. It opens
// the series' own page, where its books sit in reading order.
export default function SeriesCard({ series, publishedCount }) {
  const to = `/series/${series.slug || series.id}`;
  // The books this series has published — the same live figure the series page
  // and the library count, never a volume plan.
  const countLabel = seriesCountLabel(publishedCount);

  return (
    <Link
      to={to}
      className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300"
    >
      <div className="aspect-square bg-muted">
        <RecordImage
          record={series}
          title={series.name}
          kind="cover"
          icon={Layers}
          fit="contain"
        />
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{series.name}</h3>
        {seriesAgeLabel(series.ageBand) && (
          <p className="mt-2 text-xs font-bold text-coral">{seriesAgeLabel(series.ageBand)}</p>
        )}
        {hasText(series.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{series.description}</p>
        )}
        {Number.isFinite(publishedCount) && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <BookOpen className="w-3.5 h-3.5" />
            {countLabel}
          </p>
        )}
      </div>
    </Link>
  );
}