import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import DownloadsSheetCard from "@/components/admin/DownloadsSheetCard";

// Admin: which printables teachers and families actually download the most. Both
// kinds share one ranking — the family printables (Printable) and the Family
// Safety Printables (SafetyPrintable). Every number comes from the download_count
// field the recordPrintableDownload and recordSafetyPrintableDownload functions
// increment server-side; nothing here is estimated.
const byDownloads = (a, b) => Number(b.download_count || 0) - Number(a.download_count || 0);

export default function AdminDownloads() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [printables, safety] = await Promise.all([
        base44.entities.Printable.list("-download_count", 200).catch(() => []),
        base44.entities.SafetyPrintable.list("-download_count", 200).catch(() => []),
      ]);
      const merged = [
        ...(printables || []).map((r) => ({
          ...r,
          kind: "Printable",
          href: `/Catalog/Printables/${r.id}`,
          published: r.isPublished !== false,
        })),
        ...(safety || []).map((r) => ({
          ...r,
          kind: "Safety printable",
          href: r.slug ? `/safety-printables/${r.slug}` : null,
          published: r.status === "published",
        })),
      ].sort(byDownloads);
      setRows(merged);
      setLoading(false);
    })();
  }, []);

  const total = rows.reduce((sum, r) => sum + Number(r.download_count || 0), 0);
  const max = Math.max(1, ...rows.map((r) => Number(r.download_count || 0)));

  return (
    <div className="p-8">
      <h1 className="text-2xl font-extrabold text-foreground mb-1">Top Downloads</h1>
      <p className="text-muted-foreground mb-8">
        {loading
          ? "Loading…"
          : `${total} ${total === 1 ? "download" : "downloads"} across ${rows.length} printables`}
      </p>

      <DownloadsSheetCard />

      {loading ? (
        <div className="h-40 rounded-2xl bg-muted animate-pulse max-w-4xl" />
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center max-w-4xl">
          <FileText className="w-10 h-10 mx-auto text-muted-foreground/40" strokeWidth={1.5} />
          <p className="mt-4 text-muted-foreground">No printables yet.</p>
        </div>
      ) : (
        <div className="max-w-4xl space-y-3">
          {rows.map((r) => {
            const count = Number(r.download_count || 0);
            const label = (
              <span className="font-semibold text-foreground truncate">{r.title}</span>
            );
            return (
              <div key={`${r.kind}-${r.id}`} className="rounded-2xl bg-card border border-border p-5">
                <div className="flex items-center justify-between gap-4">
                  {r.href ? (
                    <Link to={r.href} className="min-w-0 hover:text-primary">
                      {label}
                    </Link>
                  ) : (
                    <span className="min-w-0">{label}</span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground shrink-0">
                    <Download className="w-4 h-4 text-coral" /> {count}
                  </span>
                </div>
                <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-coral"
                    style={{ width: `${Math.round((count / max) * 100)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {r.kind}
                  {r.category ? ` · ${r.category}` : ""}
                  {r.is_weekly_free ? " · this week's free printable" : ""}
                  {r.published ? "" : " · unpublished"}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}