import React from "react";
import { FileDown } from "lucide-react";
import SafetyDownloadButton from "@/components/safety/SafetyDownloadButton";
import { SP_VARIANTS, hasVariant } from "@/lib/safetyPrintables";

// The finished, blank version of this same sheet, straight from the press: a
// parent who would rather fill it in by hand can download and print it without
// typing anything first. Only the files that really exist are listed.
export default function ContactSheetDownloads({ record }) {
  if (!record) return null;
  const variants = SP_VARIANTS.filter((variant) => hasVariant(record, variant.key));
  if (!variants.length) return null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground">
        <FileDown className="w-4 h-4 text-primary" /> Ready-made PDFs
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Prefer a pen? Download the finished blank sheet and print it at home.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {variants.map((variant) => (
          <SafetyDownloadButton
            key={variant.key}
            record={record}
            variant={variant.key}
            label={variant.label}
            className="w-full inline-flex items-center justify-center gap-2 h-10 px-3 rounded-xl border border-border bg-background text-sm font-semibold text-foreground hover:border-primary/50 hover:bg-muted/60 disabled:opacity-60 transition-colors"
          />
        ))}
      </div>
    </section>
  );
}