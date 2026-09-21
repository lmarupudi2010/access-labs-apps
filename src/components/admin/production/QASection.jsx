import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle } from "lucide-react";
import StatusBadge from "@/components/admin/production/StatusBadge";
import IssueTable from "@/components/admin/production/IssueTable";
import IssueFilterBar from "@/components/admin/production/IssueFilterBar";
import ApprovalLog from "@/components/admin/production/ApprovalLog";

// QA Review section: Final QA approval (Release stage) + filterable issue log.
export default function QASection({ book, stageRec, issues, logs, onRefresh }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [severity, setSeverity] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const status = stageRec?.status || "Draft";
  const filtered = useMemo(() => {
    return (issues || []).filter((i) =>
      (severity === "All" || i.severity === severity) &&
      (statusFilter === "All" || i.status === statusFilter)
    );
  }, [issues, severity, statusFilter]);

  const act = async (payload) => {
    setBusy(true);
    try {
      await base44.functions.invoke("recordStageApproval", { bookId: book.id, stage: "Release", ...payload });
      setNotes("");
      onRefresh?.();
    } catch (e) {
      toast({ title: "Failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-bold">QA Review</h2>
        <StatusBadge status={status} />
      </header>
      <p className="text-xs text-muted-foreground">
        Final QA approval gates publishing. {stageRec?.approved_by ? `Approved by ${stageRec.approved_by}` : "Not yet approved."}
      </p>
      <textarea placeholder="Final QA notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-md border border-input p-2 text-sm" rows={2} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => act({ result: "Pass", notes })} disabled={busy || status === "Approved" || status === "Ready to Publish"}>
          <CheckCircle2 className="w-4 h-4" /> Approve Final QA
        </Button>
        <Button size="sm" variant="outline" onClick={() => act({ result: "Fail", notes })} disabled={busy}>
          <XCircle className="w-4 h-4" /> Reject
        </Button>
      </div>

      <div className="space-y-2">
        <IssueFilterBar severity={severity} setSeverity={setSeverity} status={statusFilter} setStatus={setStatusFilter} />
        <IssueTable issues={filtered} onResolved={onRefresh} onUpdated={onRefresh} />
      </div>

      {logs && logs.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Approval log</h3>
          <ApprovalLog logs={logs} />
        </div>
      )}
    </section>
  );
}