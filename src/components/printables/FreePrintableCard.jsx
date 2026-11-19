import React from "react";
import { Download, FileText } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { categoryLabel } from "@/lib/categoryLabels";
import { hasText } from "@/lib/homeUtils";

// One tile of the Free Printables grid: the sheet's thumbnail, its title and a
// single Download button that saves the PDF straight away — no detail page and
// no email in between.
export default function FreePrintableCard({ item }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full">
      <div className="relative h-40 overflow-hidden bg-muted">
        <RecordImage
          record={item}
          title={item.title}
          icon={FileText}
          className="group-hover:scale-105 transition-transform duration-500"
        />
        {hasText(item.category) && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
            {categoryLabel(item.category)}
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col flex-1 gap-4">
        <h3 className="text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        <a
          href={item.downloadUrl}
          download
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Download className="w-4 h-4" /> Download PDF
        </a>
      </div>
    </article>
  );
}