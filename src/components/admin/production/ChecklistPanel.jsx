import React from "react";
import { CheckCircle2, XCircle, CircleDot } from "lucide-react";

export default function ChecklistPanel({ checks }) {
  if (!checks || checks.length === 0) {
    return <p className="text-sm text-muted-foreground">No preflight results yet — upload a file to run the checklist.</p>;
  }
  return (
    <div className="space-y-1.5">
      {checks.map((c) => (
        <div key={c.key} className="flex items-start gap-2 text-sm">
          {c.result === "pass" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
          ) : c.result === "fail" ? (
            <XCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
          ) : (
            <CircleDot className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
          )}
          <div>
            <div className="font-medium">{c.label}</div>
            <div className="text-xs text-muted-foreground">
              {c.detail}
              {c.correction ? ` — ${c.correction}` : ""}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}