import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { categoryLabel } from "@/lib/categoryLabels";

// One sheet in the printables gallery: a clear preview thumbnail that opens the
// sheet, its kind and age band, and a download button that saves the PDF straight
// from the card. The download is counted server-side by recordPrintableDownload.
export default function ActivitySheetCard({ item }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleDownload = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("recordPrintableDownload", { printableId: item.id });
      const data = res.data || {};
      if (!data.url) {
        setError("We couldn't prepare that file. Please try again in a moment.");
        return;
      }
      window.open(data.url, "_blank", "noopener");
    } catch {
      setError("We couldn't prepare that file. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link
        to={`/Catalog/Printables/${item.id}`}
        className="relative block aspect-[3/4] overflow-hidden bg-muted/60 border-b border-border"
      >
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={`${item.title} preview`}
            fittingType="fit"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-accent/15 via-primary/10 to-accent/10 text-primary">
            <Download className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        {hasText(item.ageRange) && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
            {/^\s*\d/.test(item.ageRange) ? `Ages ${item.ageRange}` : item.ageRange}
          </span>
        )}
        {hasText(item.category) && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-muted-foreground backdrop-blur">
            {categoryLabel(item.category)}
          </span>
        )}
        {hasText(item.category) && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-muted-foreground backdrop-blur">
            {categoryLabel(item.category)}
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
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="mt-4 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {busy ? "Preparing…" : "Download free"}
        </button>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </div>
    </article>
  );
}