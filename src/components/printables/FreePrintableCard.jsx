import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import DownloadCount from "@/components/printables/DownloadCount";
import { categoryLabel } from "@/lib/categoryLabels";
import { hasText } from "@/lib/homeUtils";

// One tile of the Free Printables gallery: the sheet itself mounted on warm
// paper, like a print laid on a page. The whole card opens the printable's own
// page, where the full-size sheet and its download sit.
export default function FreePrintableCard({ item, coverUrl }) {
  const to = `/printables/${item.slug || item.id}`;

  return (
    <Link
      to={to}
      className="printable-card group"
      aria-label={`View ${item.title}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-background">
        <RecordImage
          record={item}
          src={coverUrl}
          title={item.title}
          icon={FileText}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {hasText(item.category) && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold text-primary backdrop-blur">
            {categoryLabel(item.category)}
          </span>
        )}
      </div>

      <div className="relative flex flex-1 flex-col px-1.5 pb-1.5 pt-3">
        <h3 className="font-serif text-lg font-semibold leading-snug text-foreground">
          {item.title}
        </h3>
        <DownloadCount count={item.download_count} className="pt-1.5" />
        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary">
          View &amp; print
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}