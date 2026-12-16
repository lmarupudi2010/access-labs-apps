import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import PrintablePreviewButton from "@/components/printables/PrintablePreviewButton";
import RecordImage from "@/components/shared/RecordImage";
import { hasText } from "@/lib/homeUtils";
import { categoryLabel } from "@/lib/categoryLabels";
import { ageText } from "@/lib/ageBands";

// One sheet in the printables gallery: a clear preview thumbnail that opens the
// sheet, its kind and age band, and a download button. The server hands over the
// PDF only to a visitor it allows; everyone else gets the sample pages. The
// download is counted server-side by recordPrintableDownload.
export default function ActivitySheetCard({ item }) {
  // The counter the server keeps for this sheet, updated the moment a download
  // is recorded so the card never shows a stale number.
  const [downloads, setDownloads] = useState(Number(item.download_count || 0));

  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link
        to={`/catalog/printables/${item.id}`}
        className="relative block aspect-[3/4] overflow-hidden bg-muted/60 border-b border-border"
      >
        <RecordImage
          record={item}
          title={item.title}
          icon={Download}
          fit="contain"
          className="p-2 group-hover:scale-[1.03] transition-transform duration-500"
        />
        {hasText(item.ageRange) && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
            {ageText(item) || item.ageRange}
          </span>
        )}
      </Link>

      <div className="p-5 flex flex-col flex-1">
        {hasText(item.category) && (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            {categoryLabel(item.category)}
          </p>
        )}
        <h3 className="text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        {hasText(item.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <PrintablePreviewButton
            id={item.id}
            title={item.title}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
          />
          <ProtectedDownloadButton
            kind="printable"
            id={item.id}
            title={item.title}
            icon={<Download className="w-4 h-4" />}
            onAllowed={(_url, data) => {
              if (typeof data?.download_count === "number") setDownloads(data.download_count);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
          />
        </div>
        {downloads >= 50 && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Download className="w-3.5 h-3.5" />
            Downloaded {downloads} {downloads === 1 ? "time" : "times"}
          </p>
        )}
      </div>
    </article>
  );
}