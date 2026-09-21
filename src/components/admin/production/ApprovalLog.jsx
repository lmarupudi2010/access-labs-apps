import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";

export default function ApprovalLog({ logs }) {
  if (!logs || logs.length === 0) {
    return <p className="text-sm text-muted-foreground">No approvals logged.</p>;
  }
  return (
    <div className="space-y-2">
      {logs.map((l) => (
        <div key={l.id} className="flex items-start gap-2 text-sm">
          {l.result === "Pass" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
          )}
          <div>
            <div className="font-medium">
              {l.result} · v{l.version || "—"}
            </div>
            <div className="text-xs text-muted-foreground">
              {l.reviewer} · {l.date ? new Date(l.date).toLocaleString() : ""}
              {l.notes ? ` — ${l.notes}` : ""}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}