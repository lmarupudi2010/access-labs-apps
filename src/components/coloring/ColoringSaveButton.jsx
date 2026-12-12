import React from "react";
import { Download, Loader2 } from "lucide-react";

export default function ColoringSaveButton({ onSave, disabled, saving }) {
  return (
    <button
      type="button"
      onClick={onSave}
      disabled={disabled}
      aria-busy={saving}
      className="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
    >
      {saving ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
      {saving ? "Saving…" : "Save my picture"}
    </button>
  );
}