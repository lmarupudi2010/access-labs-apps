import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Plus } from "lucide-react";
import ProductionKpiBar from "@/components/admin/production/ProductionKpiBar";
import ProductionFilterBar from "@/components/admin/production/ProductionFilterBar";
import ProductionTable from "@/components/admin/production/ProductionTable";
import { STAGES } from "@/lib/productionStages";

export default function AdminProduction() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState([]);
  const [stages, setStages] = useState([]);
  const [qaIssues, setQaIssues] = useState([]);
  const [filters, setFilters] = useState({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [b, s, q] = await Promise.all([
          base44.entities.Books.list("-created_date", 500),
          base44.entities.ProductionStage.list("-updated_date", 500),
          base44.entities.QA_Issues.list(null, 500),
        ]);
        if (cancelled) return;
        setBooks(b || []);
        setStages(s || []);
        setQaIssues(q || []);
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

  // Lookup maps for stage + severity filters
  const stagesByBookId = useMemo(() => {
    const m = {};
    for (const s of stages) {
      if (s.status === "Archived") continue;
      const key = s.title_id || s.bookId;
      (m[key] = m[key] || new Set()).add(s.stage);
    }
    return m;
  }, [stages]);

  const severityByBookId = useMemo(() => {
    const m = {};
    for (const q of qaIssues) {
      if (q.status === "Closed") continue;
      (m[q.book_id] = m[q.book_id] || new Set()).add(q.severity);
    }
    return m;
  }, [qaIssues]);

  const seriesOptions = useMemo(
    () => Array.from(new Set(books.map((b) => b.series).filter(Boolean))).sort(),
    [books]
  );

  const filtered = useMemo(() => {
    return books.filter((b) => {
      if (filters.status && b.status !== filters.status) return false;
      if (filters.series && b.series !== filters.series) return false;
      if (filters.approvalReady === "Yes" && !b.approval_ready) return false;
      if (filters.approvalReady === "No" && b.approval_ready) return false;
      if (filters.stage) {
        const bookStages = stagesByBookId[b.book_id] || new Set();
        if (!bookStages.has(filters.stage)) return false;
      }
      if (filters.severity) {
        const bookSev = severityByBookId[b.book_id] || new Set();
        if (!bookSev.has(filters.severity)) return false;
      }
      return true;
    });
  }, [books, filters, stagesByBookId, severityByBookId]);

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">Production Tracker</h1>
          <p className="text-muted-foreground">Full-story read-along book production pipeline.</p>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/Admin/Intake" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            Intake Dashboard
          </Link>
          <Link to="/Admin/Books" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <Plus className="w-4 h-4" /> New book
          </Link>
        </div>
      </header>

      <ProductionKpiBar books={books} />

      <div className="rounded-2xl border border-border bg-card p-4 soft-shadow">
        <ProductionFilterBar
          filters={filters}
          onChange={setFilters}
          seriesOptions={seriesOptions}
          stageOptions={STAGES}
        />
      </div>

      <ProductionTable books={filtered} />
    </div>
  );
}