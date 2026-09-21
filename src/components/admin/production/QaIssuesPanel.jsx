import React from "react";
import { SEVERITY_META } from "@/lib/productionStages";

const SEVERITY_CLASS = {
  High: "bg-red-100 text-red-700",
  Medium: "bg-amber-100 text-amber-700",
  Low: "bg-zinc-100 text-zinc-600",
};

const STATUS_CLASS = {
  Open: "bg-red-50 text-red-600 border border-red-200",
  Pending: "bg-amber-50 text-amber-600 border border-amber-200",
  Closed: "bg-emerald-50 text-emerald-600 border border-emerald-200",
};

export default function QaIssuesPanel({ issues }) {
  const open = issues.filter((i) => i.status !== "Closed");
  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h2 className="font-bold text-foreground mb-4">
        Open QA Issues ({open.length})
      </h2>
      {issues.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No QA issues recorded.</p>
      ) : (
        <div className="space-y-2">
          {issues.map((i) => (
            <div key={i.id} className="rounded-xl border border-border p-3 bg-background/50">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                {i.severity && (
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${SEVERITY_CLASS[i.severity] || "bg-muted text-muted-foreground"}`}>
                    {i.severity}
                  </span>
                )}
                {i.review_stage && (
                  <span className="text-xs font-medium text-muted-foreground">{i.review_stage}</span>
                )}
                {i.status && (
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_CLASS[i.status] || "bg-muted text-muted-foreground"}`}>
                    {i.status}
                  </span>
                )}
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                <Cell label="Section" value={i.page_or_section} />
                <Cell label="Issue type" value={i.issue_type} />
                <Cell label="Owner" value={i.owner} />
                <Cell label="Due date" value={i.due_date} />
              </div>
              {i.notes && <p className="mt-2 text-xs text-muted-foreground italic">{i.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Cell({ label, value }) {
  return (
    <div>
      <span className="text-muted-foreground/70">{label}: </span>
      <span className="font-medium text-foreground">{value || "—"}</span>
    </div>
  );
}