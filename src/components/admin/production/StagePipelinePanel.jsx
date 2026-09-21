import React from "react";
import StatusBadge from "@/components/admin/production/StatusBadge";
import { STAGES, STAGE_META, parseChecks } from "@/lib/productionStages";
import { CheckCircle2, XCircle } from "lucide-react";

export default function StagePipelinePanel({ stages }) {
  const map = {};
  for (const s of stages) {
    if (s.status === "Archived") continue;
    map[s.stage] = s;
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h2 className="font-bold text-foreground mb-4">Stage Pipeline</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STAGES.map((stage) => {
          const rec = map[stage];
          const checks = rec ? parseChecks(rec.preflight_results) : [];
          const passed = checks.filter((c) => c.status === "pass").length;
          const failed = checks.filter((c) => c.status === "fail").length;
          const meta = STAGE_META[stage] || {};
          return (
            <div key={stage} className="rounded-xl border border-border p-4 bg-background/50">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-sm" style={{ color: meta.color }}>
                  {stage}
                </span>
                <StatusBadge status={rec?.status || "Draft"} />
              </div>
              <dl className="space-y-1.5 text-xs">
                <Row label="Version" value={rec?.file_version || "—"} />
                <Row label="Approved by" value={rec?.approved_by || "—"} />
                <Row label="Approved date" value={rec?.approved_date || "—"} />
                <div className="flex items-center gap-3 pt-1">
                  {checks.length > 0 ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {passed}
                      </span>
                      {failed > 0 && (
                        <span className="inline-flex items-center gap-1 text-red-600">
                          <XCircle className="w-3.5 h-3.5" /> {failed}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-muted-foreground/50">No preflight checks</span>
                  )}
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground text-right truncate max-w-[140px]">{value}</dd>
    </div>
  );
}