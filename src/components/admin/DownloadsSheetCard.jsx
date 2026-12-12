import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Sheet, ExternalLink, Loader2 } from "lucide-react";

// The owner's own Google Sheet, where every printable download is logged: one
// row per download, with the resource, its category and language, and the time.
// Opening this card creates the sheet if nothing has been downloaded yet.
export default function DownloadsSheetCard() {
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await base44.functions.invoke("downloadSheet", {});
        setSheet(res.data || null);
      } catch (e) {
        setError(e?.response?.data?.error || "The downloads sheet could not be opened.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="max-w-4xl mb-6 rounded-2xl border border-border bg-card p-5">
      <h2 className="font-bold text-foreground flex items-center gap-2">
        <Sheet className="w-4 h-4 text-primary" /> Download log in Google Sheets
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Every printable download is added to a Google Sheet as it happens, so you can see which
        resources are most popular over time.
      </p>

      {loading ? (
        <p className="mt-3 text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Opening your sheet…
        </p>
      ) : error ? (
        <p className="mt-3 text-sm text-destructive">{error}</p>
      ) : sheet?.spreadsheetUrl ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a
            href={sheet.spreadsheetUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Open the downloads sheet <ExternalLink className="w-4 h-4" />
          </a>
          <span className="text-sm text-muted-foreground">
            {sheet.rowCount
              ? `${sheet.rowCount} download${sheet.rowCount === 1 ? "" : "s"} logged`
              : "No downloads logged yet"}
          </span>
        </div>
      ) : null}
    </div>
  );
}