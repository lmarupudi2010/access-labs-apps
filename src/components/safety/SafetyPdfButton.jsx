import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import useCountryContext from "@/hooks/useCountryContext";
import { allFormFields } from "@/config/safetyFillForms";
import { buildSafetyPdf, safetyPdfFileName } from "@/lib/safetyFillPdf";

// One click, three pages: the sheet, its cut-out cards and how to use it. The
// visitor's own country numbers are filled in; every other line is left blank to
// write on. The PDF is built in this browser tab — nothing is uploaded.
export default function SafetyPdfButton({ form, paper, mode = "colour", label, className }) {
  const ctx = useCountryContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const download = () => {
    setError("");
    setBusy(true);
    try {
      const country = ctx.current || { code: "OTHER", label: "Other", numbers: [] };
      const values = Object.fromEntries(allFormFields(form).map((field) => [field.key, ""]));
      for (const number of country.numbers) values[number.key] = number.value;
      const chosenPaper = paper || ctx.paperSize;
      const blob = buildSafetyPdf({ form, values, country, paper: chosenPaper, mode });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = safetyPdfFileName(form, chosenPaper, mode);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch {
      setError("We couldn't build the PDF in this browser. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className={
          className ||
          "inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 hover:bg-muted disabled:opacity-60 transition-colors"
        }
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {label || "Download 3-page PDF"}
      </button>
      {error ? <span className="text-sm text-destructive">{error}</span> : null}
    </span>
  );
}