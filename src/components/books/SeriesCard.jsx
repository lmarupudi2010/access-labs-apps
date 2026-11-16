import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Layers } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { hasText } from "@/lib/homeUtils";
import { seriesCountLabel } from "@/lib/catalogCounts";

// One series card — shared by the home strip and the all-series page. It opens
// the series' own page, where its books sit in reading order.
export default function SeriesCard({ series, publishedCount, storyCount }) {
  const to = `/series/${series.slug || series.id}`;
  // The series' own story total, not just the titles published so far, so the
  // card quotes the same number the series page does.
  const countLabel =
    Number.isFinite(storyCount) && storyCount > publishedCount
      ? `${storyCount} stories`
      : seriesCountLabel(publishedCount);

  return (
    <Link
      to={to}
      className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300"
    >
      <div className="h-40 bg-muted overflow-hidden">
        <RecordImage
          record={series}
          title={series.name}
          kind="cover"
          icon={Layers}
          className="group-hover:scale-105 transition-transform duration-500"
        />
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{series.name}</h3>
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