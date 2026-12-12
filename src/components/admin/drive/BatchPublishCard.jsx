import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Loader2, UploadCloud, AlertTriangle } from "lucide-react";

// One button for the batch publishing run: it walks the intake root in Drive and
// turns every finished folder into a book record. A folder with no cover art is
// saved as a draft, and the run reports how many are left so it can be repeated.
export default function BatchPublishCard() {
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  const run = async () => {
    setRunning(true);
    setError("");
    setSummary(null);
    try {
      const res = await base44.functions.invoke("publishDriveBooks", {});
      setSummary(res.data || res);
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Publish run failed");
    } finally {
      setRunning(false);
    }
  };

  const drafts = (summary?.results || []).filter((r) => r.needsCover);

  return (
    <section className="mb-6 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-primary" /> Publish books from Drive
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Reads every finished folder in the intake root, copies its Complete Book PDF and front cover,
            and creates the book record. Folders with no cover art are saved as drafts.
          </p>
        </div>
        <button
          onClick={run}
          disabled={running}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60 whitespace-nowrap"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
          {running ? "Publishing…" : "Publish now"}
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5" /> {error}
        </div>
      )}

      {summary && (
        <div className="mt-4 space-y-2">
          <p className="text-sm">
            {summary.published} published, {summary.drafts} draft
            {summary.drafts === 1 ? "" : "s"} waiting for a cover, {summary.failed} failed.{" "}
            {summary.remaining > 0
              ? `${summary.remaining} folder${summary.remaining === 1 ? "" : "s"} left — press Publish now again.`
              : "Nothing left to publish."}
          </p>
          {drafts.map((r) => (
            <div key={r.folder} className="text-sm flex items-center justify-between gap-2">
              <span className="truncate">
                {r.folder} · {r.title}
              </span>
              <Link to="/admin/covers" className="text-amber-600 underline whitespace-nowrap">
                Needs a cover
              </Link>
            </div>
          ))}
          {(summary.results || [])
            .filter((r) => r.skipped || r.error)
            .map((r, i) => (
              <div key={`skip-${i}`} className="text-sm flex items-center justify-between gap-2">
                <span className="truncate text-muted-foreground">{r.folder}</span>
                <span className="text-muted-foreground whitespace-nowrap">{r.error || r.skipped}</span>
              </div>
            ))}
        </div>
      )}
    </section>
  );
}