import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Printer } from "lucide-react";
import { base44 } from "@/api/base44Client";

// Top downloads: printables ranked by their real download counter.
export default function TopDownloads({ limit = 5 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await base44.entities.Printable.list("-download_count", 200).catch(() => []);
      if (!cancelled) {
        setRows((list || []).filter((p) => Number(p.download_count || 0) > 0).slice(0, limit));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [limit]);

  const total = rows.reduce((sum, p) => sum + Number(p.download_count || 0), 0);

  return (
    <section className="rounded-2xl bg-card border border-border soft-shadow p-5 max-w-4xl">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 className="text-lg font-extrabold text-foreground">Top downloads</h2>
        {!loading && rows.length > 0 && (
          <span className="text-sm text-muted-foreground">{total} downloads in total</span>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No downloads recorded yet. Counts appear here as soon as families start printing.
        </p>
      ) : (
        <ol className="space-y-2">
          {rows.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-border px-4 py-3">
              <span className="w-7 h-7 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0">
                {i + 1}
              </span>
              <span className="font-semibold text-foreground truncate flex-1">{p.title}</span>
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground shrink-0">
                <Download className="w-3.5 h-3.5" /> {Number(p.download_count || 0)}
              </span>
            </li>
          ))}
        </ol>
      )}

      <Link
        to="/Admin/Printables"
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
      >
        <Printer className="w-4 h-4" /> Manage printables
      </Link>
    </section>
  );
}