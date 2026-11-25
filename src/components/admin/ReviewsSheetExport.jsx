import React, { useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// One button that copies every parent review and rating into the owner's Google
// Sheet. The first export creates the sheet; later exports rewrite the same one,
// so the sheet always matches what the site holds.
export default function ReviewsSheetExport() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [sheetUrl, setSheetUrl] = useState("");

  const exportNow = async () => {
    setBusy(true);
    try {
      const res = await base44.functions.invoke("exportReviewsToSheet", {});
      const data = res.data || {};
      setSheetUrl(data.spreadsheetUrl || "");
      toast({
        title: "Exported to Google Sheets",
        description: `${data.rows} ${data.rows === 1 ? "review" : "reviews"} written to your sheet.`,
      });
    } catch (e) {
      toast({
        title: "Export failed",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={exportNow}
        disabled={busy}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
        {busy ? "Exporting..." : "Export to Google Sheets"}
      </button>
      {sheetUrl && (
        <a
          href={sheetUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-semibold text-primary hover:text-accent"
        >
          Open the review sheet
        </a>
      )}
    </div>
  );
}