import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, ChevronRight, Plus } from "lucide-react";
import StatusBadge from "@/components/admin/production/StatusBadge";
import { STAGES, READY_STATUS } from "@/lib/productionStages";

export default function AdminProduction() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState([]);
  const [stages, setStages] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [b, s] = await Promise.all([
          base44.entities.Book.list("-created_date", 200),
          base44.entities.ProductionStage.list("-updated_date", 500),
        ]);
        if (cancelled) return;
        setBooks(b || []);
        setStages(s || []);
      } catch (e) {
        toast({ title: "Load failed", description: e.message, variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const stagesByBook = {};
  for (const s of stages) {
    if (s.status === "Archived") continue;
    (stagesByBook[s.bookId] = stagesByBook[s.bookId] || {})[s.stage] = s;
  }

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Production Tracker</h1>
          <p className="text-muted-foreground">Full-story read-along book production pipeline.</p>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/Admin/Intake" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            Intake Dashboard
          </Link>
          <Link to="/Admin/Books">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              <Plus className="w-4 h-4" /> New book
            </span>
          </Link>
        </div>
      </header>

      {books.length === 0 && <p className="text-muted-foreground">No books yet.</p>}

      <div className="space-y-4">
        {books.map((b) => {
          const map = stagesByBook[b.id] || {};
          const ready = map["Release"]?.status === READY_STATUS;
          return (
            <Link
              key={b.id}
              to={`/Admin/Production/${b.id}`}
              className="block rounded-2xl border border-border bg-card p-5 soft-shadow hover:border-primary/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-extrabold text-lg truncate">{b.title}</h2>
                  <p className="text-xs text-muted-foreground">
                    {b.author || "—"} · {b.pageCount || 0} pages · {b.trimSize || "no trim"} · {b.language || "en"}
                    {b.isbn ? ` · ISBN ${b.isbn}` : ""} {b.versionNumber ? ` · v${b.versionNumber}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {ready && <StatusBadge status={READY_STATUS} />}
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {STAGES.map((s) => (
                  <div key={s} className="flex items-center gap-1.5 text-xs">
                    <span className="text-muted-foreground">{s}</span>
                    <StatusBadge status={map[s]?.status || "Draft"} />
                  </div>
                ))}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}