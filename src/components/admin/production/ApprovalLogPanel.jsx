import React from "react";
import { History } from "lucide-react";

export default function ApprovalLogPanel({ logs }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h2 className="font-bold text-foreground mb-4 flex items-center gap-2">
        <History className="w-5 h-5 text-primary" /> Approval History ({logs.length})
      </h2>
      {logs.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No approvals logged.</p>
      ) : (
        <div className="space-y-2">
          {logs.map((l) => (
            <div key={l.id} className="flex items-center gap-3 rounded-xl border border-border p-3 bg-background/50">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                  l.result === "Pass" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                }`}
              >
                {l.result || "—"}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-x-3 text-sm">
                  <span className="font-semibold text-foreground">{l.stage || "—"}</span>
                  <span className="text-muted-foreground">{l.reviewer || "—"}</span>
                  <span className="text-muted-foreground text-xs">{l.date || "—"}</span>
                  {l.version && <span className="text-muted-foreground text-xs font-mono">{l.version}</span>}
                </div>
                {l.notes && <p className="text-xs text-muted-foreground mt-0.5">{l.notes}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}