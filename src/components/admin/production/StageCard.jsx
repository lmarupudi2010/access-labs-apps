import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TERMINAL_STATUS, parseChecks } from "@/lib/productionStages";

export default function StageCard({ stage, rec, busy, onApprove, bookId }) {
  const status = rec?.status || "Not started";
  const terminal = status === TERMINAL_STATUS[stage];
  const checks = parseChecks(rec?.preflight_results);
  const fails = checks.filter((c) => c.result === "fail").length;
  const manual = checks.filter((c) => c.result === "manual").length;
  const pass = checks.length - fails - manual;

  return (
    <div className="rounded-xl border border-border p-3 bg-background/60 flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wide">{stage}</span>
        {terminal && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
      </div>
      <div className="text-sm font-semibold leading-tight">{status}</div>
      {rec?.file_version && <div className="text-xs text-muted-foreground">{rec.file_version.startsWith("v") ? rec.file_version : `v${rec.file_version}`}</div>}
      {checks.length > 0 && (
        <div className="text-xs text-muted-foreground">
          {pass} pass · {fails} fail · {manual} manual
        </div>
      )}
      <div className="flex items-center gap-1.5 mt-auto pt-1">
        {!terminal && stage !== "Release" && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={onApprove}
            disabled={busy || !rec}
          >
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : "Approve"}
          </Button>
        )}
        <Link
          to={`/Admin/Production/${bookId}/${stage}`}
          className="text-xs font-semibold text-primary inline-flex items-center gap-0.5 hover:underline"
        >
          Open <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}