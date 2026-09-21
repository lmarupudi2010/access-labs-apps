import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, RefreshCw, AlertTriangle, FolderUp } from "lucide-react";

const STATUS_COLUMNS = ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"];

const VERSION_FIELDS = [
  { key: "cover_version", label: "Cover" },
  { key: "interior_version", label: "Interior" },
  { key: "audio_version", label: "Audio" },
  { key: "timing_version", label: "Timing" },
  { key: "qa_version", label: "QA" },
];

function statusColor(status) {
  switch (status) {
    case "Approved": return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Under Review": return "bg-amber-100 text-amber-700 border-amber-200";
    case "Needs Fixes": return "bg-red-100 text-red-700 border-red-200";
    case "Uploaded": return "bg-blue-100 text-blue-700 border-blue-200";
    case "Archived": return "bg-zinc-100 text-zinc-500 border-zinc-200";
    default: return "bg-muted text-muted-foreground border-border";
  }
}

function PackageCard({ pkg }) {
  const blocking = pkg.blocking_issues_count > 0;
  const hasMissing = (pkg.missing_files || []).length > 0;
  return (
    <Link
      to={`/Admin/Production/${pkg.book_id}`}
      className={`block rounded-xl border bg-card p-4 soft-shadow hover:border-primary/40 transition-colors ${
        blocking ? "border-red-300" : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-sm leading-tight truncate">{pkg.title || pkg.book_id}</h3>
        {blocking && <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />}
      </div>
      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{pkg.drive_folder || pkg.book_id}</p>

      <div className="mt-2.5 flex flex-wrap gap-1">
        {VERSION_FIELDS.map((v) => {
          const val = pkg[v.key];
          return (
            <span
              key={v.key}
              className={`text-[10px] px-1.5 py-0.5 rounded-md border ${
                blocking ? "bg-red-50 text-red-700 border-red-200" : "bg-muted text-muted-foreground border-border"
              }`}
              title={`${v.label} version`}
            >
              {v.label[0]}:{val || "—"}
            </span>
          );
        })}
      </div>

      {hasMissing && (
        <div className="mt-2 text-[11px] text-red-700">
          Missing: {(pkg.missing_files || []).slice(0, 3).join(", ")}
          {(pkg.missing_files || []).length > 3 ? "…" : ""}
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-2 text-[11px]">
        <span className={`px-1.5 py-0.5 rounded-md border ${statusColor(pkg.publication_status)}`}>
          {pkg.publication_status}
        </span>
        <span className="text-muted-foreground">
          {pkg.open_issues_count} open{blocking ? ` · ${pkg.blocking_issues_count} blocking` : ""}
        </span>
      </div>

      {pkg.review_stage_summary && (
        <p className="mt-1.5 text-[10px] text-muted-foreground line-clamp-2">{pkg.review_stage_summary}</p>
      )}
    </Link>
  );
}

export default function AdminIntake() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [packages, setPackages] = useState([]);

  const load = useCallback(async () => {
    try {
      const list = await base44.entities.BookPackage.list("-last_updated", 500);
      setPackages(list || []);
    } catch (e) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const runScan = async () => {
    setScanning(true);
    try {
      const res = await base44.functions.invoke("processIntakePackage", {});
      const data = res.data || res;
      const results = data.results || [];
      const ingested = results.filter((r) => r.status === "ingested").length;
      const updated = results.filter((r) => r.status === "updated").length;
      const errors = results.filter((r) => r.status === "error").length;
      toast({
        title: `Intake scan complete`,
        description: `${ingested} ingested · ${updated} updated${errors ? ` · ${errors} errors` : ""}`,
        variant: errors ? "destructive" : "default",
      });
      await load();
    } catch (e) {
      toast({ title: "Scan failed", description: e.message, variant: "destructive" });
    } finally {
      setScanning(false);
    }
  };

  const byStatus = {};
  for (const s of STATUS_COLUMNS) byStatus[s] = [];
  for (const p of packages) {
    const s = STATUS_COLUMNS.includes(p.publication_status) ? p.publication_status : "Draft";
    byStatus[s].push(p);
  }

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Intake Dashboard</h1>
          <p className="text-muted-foreground">
            CSV-first intake review board, grouped by production status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/Admin/Production"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <FolderUp className="w-4 h-4" /> Tracker
          </Link>
          <button
            onClick={runScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Run intake scan
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : packages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
          No intake packages yet. Run an intake scan to populate the board from the Drive intake folder.
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUS_COLUMNS.map((s) => (
            <div key={s} className="min-w-[260px] w-[260px] shrink-0">
              <div className="flex items-center justify-between mb-3 sticky top-0">
                <span className={`text-xs font-bold px-2 py-1 rounded-md border ${statusColor(s)}`}>{s}</span>
                <span className="text-xs text-muted-foreground">{byStatus[s].length}</span>
              </div>
              <div className="space-y-3">
                {byStatus[s].length === 0 ? (
                  <p className="text-xs text-muted-foreground italic px-1">—</p>
                ) : (
                  byStatus[s].map((p) => <PackageCard key={p.id} pkg={p} />)
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}