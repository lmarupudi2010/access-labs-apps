import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, Rocket } from "lucide-react";
import { STAGES, TERMINAL_STATUS, READY_STATUS, STAGE_META } from "@/lib/productionStages";
import StageCard from "@/components/admin/production/StageCard";

export default function AdminProduction() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState([]);
  const [stages, setStages] = useState([]);
  const [busy, setBusy] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [b, s] = await Promise.all([
        base44.entities.Book.list("-created_date", 200),
        base44.entities.ProductionStage.list("-updated_date", 500),
      ]);
      setBooks(b || []);
      setStages(s || []);
    } catch (e) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const stagesByBook = {};
  for (const s of stages) {
    (stagesByBook[s.bookId] = stagesByBook[s.bookId] || {})[s.stage] = s;
  }

  const approve = async (bookId, stage) => {
    setBusy(`${bookId}:${stage}`);
    try {
      await base44.functions.invoke("recordStageApproval", { bookId, stage, result: "Pass", notes: "Approved from workspace" });
      toast({ title: `${stage} approved` });
      await load();
    } catch (e) {
      toast({ title: "Approve failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const setReady = async (bookId) => {
    setBusy(`${bookId}:release`);
    try {
      const r = await base44.functions.invoke("setReleaseStatus", { bookId });
      toast({ title: r.data?.status === READY_STATUS ? "Ready to publish" : "Updated", description: r.data?.status });
      await load();
    } catch (e) {
      toast({ title: "Not ready", description: (e.response?.data?.missing || []).join("; ") || e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold">Production Pipeline</h1>
        <p className="text-muted-foreground">Track every book from upload through Ready to Publish.</p>
      </header>
      {books.length === 0 && <p className="text-muted-foreground">No books yet.</p>}
      <div className="space-y-6">
        {books.map((b) => {
          const map = stagesByBook[b.id] || {};
          const allTerminal = STAGES.every((s) => map[s]?.status === TERMINAL_STATUS[s]);
          const releaseReady = map["Release"]?.status === READY_STATUS;
          return (
            <div key={b.id} className="rounded-2xl border border-border bg-card p-5 soft-shadow">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-extrabold text-lg">{b.title}</h2>
                  <p className="text-xs text-muted-foreground">{b.pageCount || 0} pages · import {b.importStatus || "none"}</p>
                </div>
                <div className="flex items-center gap-2">
                  {releaseReady ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" /> Ready to publish
                    </span>
                  ) : allTerminal ? (
                    <Button size="sm" onClick={() => setReady(b.id)} disabled={busy === `${b.id}:release`}>
                      <Rocket className="w-4 h-4" /> Set Ready to Publish
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {STAGES.map((s) => (
                  <StageCard
                    key={s}
                    stage={s}
                    rec={map[s]}
                    busy={busy === `${b.id}:${s}`}
                    onApprove={() => approve(b.id, s)}
                    bookId={b.id}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}