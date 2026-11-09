import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";

// The frame every phonics lesson wears: where you are, the way back, and one
// clear finish button. Sized for a phone first — big text, big targets.
export default function LessonShell({
  unitTitle,
  title,
  subtitle,
  backTo,
  canFinish = true,
  onFinish,
  finishLabel = "Finish lesson",
  children,
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <Link
          to={backTo || "/learn-to-read"}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        {unitTitle && (
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {unitTitle}
          </span>
        )}
      </div>

      <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground text-balance">{title}</h1>
      {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}

      <div className="mt-6 rounded-3xl border border-border bg-card p-5 md:p-8 soft-shadow">{children}</div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onFinish}
          disabled={!canFinish}
          className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-2xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Check className="w-5 h-5" /> {finishLabel}
        </button>
      </div>
    </div>
  );
}