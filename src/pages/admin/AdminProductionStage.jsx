import React, { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, CheckCircle2, XCircle, Rocket, FileText, ExternalLink } from "lucide-react";
import {
  STAGES,
  TERMINAL_STATUS,
  READY_STATUS,
  parseChecks,
} from "@/lib/productionStages";
import UploadDropzone from "@/components/admin/production/UploadDropzone";
import ChecklistPanel from "@/components/admin/production/ChecklistPanel";
import IssueTable from "@/components/admin/production/IssueTable";
import ApprovalLog from "@/components/admin/production/ApprovalLog";
import PlaybackTestPanel from "@/components/admin/production/PlaybackTestPanel";

export default function AdminProductionStage() {
  const { bookId, stage } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [book, setBook] = useState(null);
  const [rec, setRec] = useState(null);
  const [issues, setIssues] = useState([]);
  const [logs, setLogs] = useState([]);
  const [allStages, setAllStages] = useState({});
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, stageRecs, issueRecs, logRecs] = await Promise.all([
        base44.entities.Book.get(bookId),
        base44.entities.ProductionStage.filter({ bookId }, null, 50),
        base44.entities.ProductionIssue.filter({ bookId, stage }, "-created_date", 200),
        base44.entities.QAApprovalLog.filter({ bookId, stage }, "-date", 50),
      ]);
      setBook(b);
      const map = {};
      for (const s of stageRecs || []) map[s.stage] = s;
      setAllStages(map);
      setRec(map[stage] || null);
      setIssues(issueRecs || []);
      setLogs(logRecs || []);
    } catch (e) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [bookId, stage, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async (result) => {
    setBusy(true);
    try {
      await base44.functions.invoke("recordStageApproval", { bookId, stage, result, notes });
      toast({ title: result === "Pass" ? "Approved" : "Rejected" });
      setNotes("");
      await load();
    } catch (e) {
      toast({ title: "Failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const advance = async () => {
    setBusy(true);
    try {
      await base44.functions.invoke("recordStageApproval", { bookId, stage, action: "advance" });
      await load();
    } catch (e) {
      toast({ title: "Failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const setReady = async () => {
    setBusy(true);
    try {
      const r = await base44.functions.invoke("setReleaseStatus", { bookId });
      toast({ title: r.data?.status === READY_STATUS ? "Ready to publish" : "Updated", description: r.data?.status });
      await load();
    } catch (e) {
      toast({ title: "Not ready", description: (e.response?.data?.missing || []).join("; ") || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const previewFile = async () => {
    try {
      const r = await base44.functions.invoke("getProductionFileUrl", { bookId, stage });
      if (r.data?.signed_url) window.open(r.data.signed_url, "_blank");
    } catch (e) {
      toast({ title: "No file", description: e.response?.data?.error || e.message, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const terminal = rec?.status === TERMINAL_STATUS[stage];
  const checks = parseChecks(rec?.preflight_results);

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <Link to="/Admin/Production" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3">
        <ArrowLeft className="w-4 h-4" /> Back to pipeline
      </Link>
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold">{book?.title} — {stage}</h1>
        <p className="text-muted-foreground">
          Status: <span className="font-semibold text-foreground">{rec?.status || "Not started"}</span>
          {rec?.file_version ? ` · v${rec.file_version}` : ""}
        </p>
      </header>

      <div className="grid md:grid-cols-2 gap-6">
        <section className="space-y-4">
          {stage !== "Release" && <UploadDropzone bookId={bookId} stage={stage} onDone={load} />}

          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-bold mb-2">Preflight checklist</h2>
            <ChecklistPanel checks={checks} />
          </div>

          {stage === "Interior" && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={previewFile}>
                <FileText className="w-4 h-4" /> Preview uploaded PDF
              </Button>
              <Link to={`/Admin/PdfReview/${bookId}`}>
                <Button size="sm" variant="outline">
                  <ExternalLink className="w-4 h-4" /> Page review screen
                </Button>
              </Link>
            </div>
          )}

          {stage === "ReadAlong" && (
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="font-bold mb-2">Playback test</h2>
              <PlaybackTestPanel bookId={bookId} onAdvanced={load} />
            </div>
          )}

          {stage === "Release" && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <h2 className="font-bold">Release gate</h2>
              {STAGES.filter((s) => s !== "Release").map((s) => (
                <div key={s} className="flex items-center justify-between text-sm">
                  <span>{s}: {TERMINAL_STATUS[s]}</span>
                  {allStages[s]?.status === TERMINAL_STATUS[s] ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <XCircle className="w-4 h-4 text-muted-foreground" />
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between text-sm">
                <span>Release: {TERMINAL_STATUS.Release}</span>
                {terminal || rec?.status === READY_STATUS ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <Button size="sm" onClick={() => approve("Pass")} disabled={busy || terminal}>
                <CheckCircle2 className="w-4 h-4" /> Approve Release (Final QA)
              </Button>
              {terminal && rec?.status !== READY_STATUS && (
                <Button size="sm" onClick={setReady} disabled={busy}>
                  <Rocket className="w-4 h-4" /> Set Ready to Publish
                </Button>
              )}
              {rec?.status === READY_STATUS && (
                <p className="text-emerald-600 font-semibold text-sm">Ready to publish ✓</p>
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          {stage !== "Release" && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <h2 className="font-bold">Review</h2>
              <textarea
                placeholder="Approval / rejection notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-md border border-input p-2 text-sm"
                rows={2}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => approve("Pass")} disabled={busy || terminal}>
                  <CheckCircle2 className="w-4 h-4" /> Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => approve("Fail")} disabled={busy}>
                  <XCircle className="w-4 h-4" /> Reject
                </Button>
                {stage === "ReadAlong" && (
                  <Button size="sm" variant="outline" onClick={advance} disabled={busy}>
                    Advance →
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-bold mb-2">Issues</h2>
            <IssueTable issues={issues} onResolved={load} />
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-bold mb-2">Approval log</h2>
            <ApprovalLog logs={logs} />
          </div>
        </section>
      </div>
    </div>
  );
}