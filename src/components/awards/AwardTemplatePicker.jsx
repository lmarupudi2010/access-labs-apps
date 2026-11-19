import React from "react";
import { Upload, X } from "lucide-react";
import { AWARD_TEMPLATES } from "@/lib/awardTemplates";

// Pick one of the certificate designs before the award is made, or upload your
// own artwork to sit behind it. Real radio inputs, so arrow keys move between
// designs and the choice is announced.
export default function AwardTemplatePicker({ value, onChange, art, artError, onArt }) {
  const custom = value === "custom";
  return (
    <fieldset>
      <legend className="block font-bold text-foreground">Choose a design</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {AWARD_TEMPLATES.map((template) => (
          <label key={template.id} className="relative cursor-pointer">
            <input
              type="radio"
              name="award-template"
              value={template.id}
              checked={value === template.id}
              onChange={() => onChange(template.id)}
              className="peer sr-only"
            />
            <span className="flex h-full items-center gap-3 rounded-2xl border border-border bg-background p-3 transition-colors hover:border-primary/40 peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
              <span className={`award-chip award-${template.id}`} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-bold text-foreground">{template.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {template.blurb}
                </span>
              </span>
            </span>
          </label>
        ))}
      </div>

      {custom ? (
        <div className="mt-2 rounded-2xl border border-dashed border-border bg-background p-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
              <Upload className="w-4 h-4" aria-hidden="true" />
              {art ? "Choose another image" : "Upload an image"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => onArt(e.target.files?.[0] || null)}
              />
            </label>
            {art ? (
              <button
                type="button"
                onClick={() => onArt(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <X className="w-4 h-4" aria-hidden="true" /> Remove
              </button>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Your image fills the sheet behind the award, so leave room around the middle. JPG, PNG
            or WebP, up to 10 MB.
          </p>
          {artError ? (
            <p role="alert" className="mt-1.5 text-sm font-bold text-destructive">
              {artError}
            </p>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}