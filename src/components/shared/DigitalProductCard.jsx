import React from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Pencil } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { hasText } from "@/lib/homeUtils";
import { recordHasFile, useDownloadableIds } from "@/lib/protectedDownloads";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import { isFillable } from "@/lib/printableFill";
import DigitalBuyButton from "@/components/shared/DigitalBuyButton";

export default function DigitalProductCard({ item }) {
  const downloadableIds = useDownloadableIds("digital");
  const hasDownload = recordHasFile("digital", item, downloadableIds);
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <div className="relative aspect-[3/4] overflow-hidden bg-muted">
        <RecordImage
          record={item}
          title={item.title}
          icon={FileText}
          fit="contain"
        />
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        {hasText(item.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {item.isFree === false ? (
            <DigitalBuyButton product={item} />
          ) : hasDownload ? (
            <ProtectedDownloadButton
              kind="digital"
              id={item.id}
              title={item.title}
              icon={<Download className="w-4 h-4" />}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-semibold hover:bg-accent/90 disabled:opacity-60 transition-colors"
            />
          ) : (
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed">
              Coming Soon
            </span>
          )}
          {isFillable(item) && (
            <Link
              to={`/fill-printable/${item.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary text-sm font-semibold hover:bg-primary/10 transition-colors"
            >
              <Pencil className="w-4 h-4" /> Fill online
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}