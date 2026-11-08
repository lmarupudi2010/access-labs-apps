import React, { useEffect, useState } from "react";
import { Download, Loader2, FileCheck2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { summarize, missingFiles, downloadCsv } from "@/lib/tptPrep";
import TptSummaryCards from "@/components/admin/tpt/TptSummaryCards";
import TptFileChecklist from "@/components/admin/tpt/TptFileChecklist";
import TptTable from "@/components/admin/tpt/TptTable";

// Admin-only preparation for a Teachers Pay Teachers upload. Nothing here
// publishes, prices or changes a live page: it derives listing columns from the
// records themselves, makes the preview files, and exports a CSV.
export default function AdminTpt() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [records, setRecords] = useState(null);
  const [busy, setBusy] = useState("");

  const load = async () => {
    const rows = await base44.entities.SafetyPrintable.list("-created_date", 200);
    setRecords(rows || []);
  };

  useEffect(() => {
    load().catch(() => setRecords([]));
  }, []);

  const exportCsv = async () => {
    setBusy("csv");
    try {
      const response = await base44.functions.invoke("tptExportCsv", {});
      downloadCsv(typeof response.data === "string" ? response.data : String(response.data || ""));
      toast({ title: "CSV exported" });
    } catch {
      toast({ title: "Couldn't export the CSV just now", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  // Runs the builder in batches until nothing is left to make for this record set.
  const buildFiles = async (fnName, label) => {
    setBusy(fnName);
    try {
      let built = 0;
      for (let round = 0; round < 20; round += 1) {
        const response = await base44.functions.invoke(fnName, { limit: 6 });
        const made = response.data?.built || 0;
        built += made;
        if (!made) break;
      }
      await load();
      toast({ title: built ? `${label}: ${built} made` : `${label}: nothing left to make` });
    } catch {
      toast({ title: `Couldn't build the ${label.toLowerCase()} just now`, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  if (records === null) {
    return (
      <div className="p-8 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading printables…
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="p-8">
        <h1 className="font-display text-2xl font-extrabold text-foreground">Not available</h1>
        <p className="mt-2 text-muted-foreground">This preparation view is for admins only.</p>
      </div>
    );
  }

  const counts = summarize(records);
  const filesToMake = missingFiles(records);

  return (
    <div className="p-4 sm:p-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-foreground">
            Teachers Pay Teachers preparation
          </h1>
          <p className="mt-1 text-sm sm:text-base text-muted-foreground">
            Listing columns derived from the printables' own data. Nothing is published, priced or
            changed on the live site.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={busy === "csv"}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {busy === "csv" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => buildFiles("tptMakePreviewPdf", "Preview PDFs")}
            disabled={!!busy}
            className="inline-flex items-center gap-2 rounded-xl bg-muted px-4 py-2.5 font-semibold text-foreground hover:bg-muted/70 disabled:opacity-60"
          >
            {busy === "tptMakePreviewPdf" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileCheck2 className="w-4 h-4" />
            )}
            Build preview PDFs
          </button>
          <button
            type="button"
            onClick={() => buildFiles("tptMakeThumbnail", "Thumbnails")}
            disabled={!!busy}
            className="inline-flex items-center gap-2 rounded-xl bg-muted px-4 py-2.5 font-semibold text-foreground hover:bg-muted/70 disabled:opacity-60"
          >
            {busy === "tptMakeThumbnail" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileCheck2 className="w-4 h-4" />
            )}
            Build thumbnails
          </button>
        </div>
      </div>

      <TptSummaryCards counts={counts} total={records.length} />
      <TptFileChecklist rows={filesToMake} />
      <TptTable records={records} />
    </div>
  );
}