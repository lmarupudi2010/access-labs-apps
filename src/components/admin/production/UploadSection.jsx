import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, FileText } from "lucide-react";
import StatusBadge from "@/components/admin/production/StatusBadge";
import UploadDropzone from "@/components/admin/production/UploadDropzone";
import ChecklistPanel from "@/components/admin/production/ChecklistPanel";
import ApprovalLog from "@/components/admin/production/ApprovalLog";
import { parseChecks } from "@/lib/productionStages";

// One upload section (Cover / Interior / Narration Audio / Read-Along Timing).
export default function UploadSection({ section, book, stageRec, issues, logs, onRefresh }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");

  const status = stageRec?.status || "Draft";
  const terminal = status === "Approved";
  const allChecks = parseChecks(stageRec?.preflight_results);
  const checks = allChecks.filter((c) => section.checks.includes(c.key));
  const version = section.fileKind === "timing" ? stageRec?.secondary_file_version : stageRec?.file_version;
  const recheckTasks = (issues || []).filter((i) => i.stage === section.stage && i.status === "Open" && (i.location === "spine" || i.location === "sync"));

  const act = async (payload) => {
    setBusy(true);
    try {
      await base44.functions.invoke("recordStageApproval", { bookId: book.id, stage: section.stage, ...payload });
      setNotes("");
      onRefresh?.();
    } catch (e) {
      toast({ title: "Failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    try {
      const r = await base44.functions.invoke("getProductionFileUrl", { bookId: book.id, stage: section.stage, fileKind: section.fileKind });
      if (r.data?.signed_url) window.open(r.data.signed_url, "_blank");
    } catch (e) {
      toast({ title: "No file", description: e.response?.data?.error || e.message, variant: "destructive" });
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-bold">{section.label}</h2>
        <StatusBadge status={status} />
      </header>

      <div className="text-xs text-muted-foreground">
        {version ? `File ${version.startsWith("v") ? version : `v${version}`}` : "No file uploaded"}
        {stageRec?.approved_by && ` · approved by ${stageRec.approved_by}`}
      </div>

      {recheckTasks.length > 0 && (
        <div className="rounded-md bg-amber-50 border border-amber-200 p-2 text-xs text-amber-800">
          <strong>Automatic re-check required:</strong>
          <ul className="list-disc pl-5 mt-1">
            {recheckTasks.map((t) => (
              <li key={t.id}>{t.description}</li>
            ))}
          </ul>
        </div>
      )}

      <UploadDropzone bookId={book.id} stage={section.stage} fileKind={section.fileKind} onDone={onRefresh} />

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Checklist</h3>
        <ChecklistPanel checks={checks} />
      </div>

      {stageRec && (section.fileKind === "primary" ? stageRec.file_url : stageRec.secondary_file_url) && (
        <Button size="sm" variant="outline" onClick={preview}>
          <FileText className="w-4 h-4" /> Preview file
        </Button>
      )}

      <div className="space-y-2">
        <textarea placeholder="Approval / rejection notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-md border border-input p-2 text-sm" rows={2} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => act({ result: "Pass", notes })} disabled={busy || terminal}>
            <CheckCircle2 className="w-4 h-4" /> Approve
          </Button>
          <Button size="sm" variant="outline" onClick={() => act({ result: "Fail", notes })} disabled={busy}>
            <XCircle className="w-4 h-4" /> Reject
          </Button>
          <Button size="sm" variant="outline" onClick={() => act({ action: "submit" })} disabled={busy || terminal}>
            Submit for review
          </Button>
        </div>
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