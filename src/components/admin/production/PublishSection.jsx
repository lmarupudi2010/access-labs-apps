import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Rocket, Loader2, CheckCircle2, XCircle } from "lucide-react";
import StatusBadge from "@/components/admin/production/StatusBadge";
import { STAGES, TERMINAL_STATUS, READY_STATUS } from "@/lib/productionStages";

// Publish Approval section: the hard gate. Stays locked until all four stages
// are Approved with Pass logs; then "Set Ready to Publish" calls setReleaseStatus.
export default function PublishSection({ book, stages, onRefresh }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const release = stages["Release"];
  const releaseReady = release?.status === READY_STATUS;

  const setReady = async () => {
    setBusy(true);
    try {
      const r = await base44.functions.invoke("setReleaseStatus", { bookId: book.id });
      toast({ title: r.data?.status === READY_STATUS ? "Ready to publish" : "Updated", description: r.data?.status });
      onRefresh?.();
    } catch (e) {
      toast({ title: "Not ready to publish", description: (e.response?.data?.missing || []).join("; ") || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Publish Approval</h2>
        <StatusBadge status={release?.status || "Draft"} />
      </header>
      <div className="space-y-1">
        {STAGES.map((s) => (
          <div key={s} className="flex items-center justify-between text-sm">
            <span>{s}: {TERMINAL_STATUS[s]}</span>
            {stages[s]?.status === TERMINAL_STATUS[s] || (s === "Release" && releaseReady) ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : (
              <XCircle className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
        ))}
      </div>
      {releaseReady ? (
        <p className="text-emerald-600 font-semibold text-sm flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Ready to publish — the live publish flow is unaffected.
        </p>
      ) : (
        <Button size="sm" onClick={setReady} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Set Ready to Publish
        </Button>
      )}
    </section>
  );
}