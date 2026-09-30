import React from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Star } from "lucide-react";
import AssetUpload from "@/components/admin/safety/AssetUpload";
import { SP_VARIANTS, ageLabel, formatLabel, variantCount } from "@/lib/safetyPrintables";

// One safety printable in the admin: the four PDF variants, the preview image,
// and the real download count for each — never a number we invented.
export default function SafetyPrintableAdminCard({ record, onSaved, onMakeWeekly, busy }) {
  const total = Number(record.download_count || 0);

  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-foreground">{record.title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            /{record.slug} · {record.category || "no category"} · {ageLabel(record)} ·{" "}
            {formatLabel(record.format)}
            {record.is_fillable ? " · filled in the browser" : ""} · {record.status}
          </p>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            {total > 0 ? `${total} download${total === 1 ? "" : "s"}` : "No downloads yet"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onMakeWeekly(record.id)}
            disabled={busy || record.is_weekly_free}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 ${
              record.is_weekly_free
                ? "bg-coral/10 text-coral"
                : "bg-muted text-foreground hover:bg-muted/70"
            }`}
          >
            <Star className="w-4 h-4" />
            {record.is_weekly_free ? "This week's free printable" : "Make this week's free"}
          </button>
          <Link
            to={`/safety-printables/${record.slug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" /> View page
          </Link>
        </div>
      </div>

      <div className="mt-4">
        {SP_VARIANTS.map((variant) => (
          <AssetUpload
            key={variant.key}
            record={record}
            field={`pdf_${variant.key}`}
            label={variant.label}
            hint={
              record[`pdf_${variant.key}`]
                ? "PDF uploaded — this version can be downloaded"
                : "No PDF — no download is offered for this version"
            }
            count={variantCount(record, variant.key)}
            onSaved={onSaved}
          />
        ))}
        <AssetUpload
          record={record}
          field="answer_key_pdf"
          label="Answer key PDF"
          hint={
            record.answer_key_pdf
              ? "Shown as its own “Answer key” download on the printable page"
              : "No answer key yet — no answer-key download is offered"
          }
          onSaved={onSaved}
        />
        <AssetUpload
          record={record}
          field="preview_image"
          label="Preview image"
          accept="image/*"
          hint={
            record.preview_image
              ? "Shown on the grid card and the printable page"
              : "No preview image yet — cards show a placeholder"
          }
          onSaved={onSaved}
        />
      </div>
    </div>
  );
}