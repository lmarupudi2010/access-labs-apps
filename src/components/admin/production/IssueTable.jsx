import React from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { SEVERITY_META } from "@/lib/productionStages";

export default function IssueTable({ issues, onResolved }) {
  if (!issues || issues.length === 0) {
    return <p className="text-sm text-muted-foreground">No issues recorded.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground border-b border-border">
            <th className="py-2 pr-3">Severity</th>
            <th className="py-2 pr-3">Location</th>
            <th className="py-2 pr-3">Description</th>
            <th className="py-2 pr-3">Correction</th>
            <th className="py-2 pr-3">Reviewer</th>
            <th className="py-2 pr-3">Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {issues.map((i) => (
            <tr key={i.id} className="border-b border-border/60 align-top">
              <td className="py-2 pr-3 font-semibold" style={{ color: SEVERITY_META[i.severity]?.color }}>
                {i.severity}
              </td>
              <td className="py-2 pr-3 whitespace-nowrap">{i.location}</td>
              <td className="py-2 pr-3 max-w-xs">{i.description}</td>
              <td className="py-2 pr-3 max-w-xs text-muted-foreground">{i.recommended_correction}</td>
              <td className="py-2 pr-3 text-xs">{i.reviewer}</td>
              <td className="py-2 pr-3">
                {i.status === "Resolved" ? (
                  <span className="text-emerald-600">Resolved</span>
                ) : (
                  <span className="text-amber-600">Open</span>
                )}
              </td>
              <td className="py-2 pr-3">
                {i.status === "Open" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={async () => {
                      await base44.entities.ProductionIssue.update(i.id, {
                        status: "Resolved",
                        resolved_date: new Date().toISOString(),
                      });
                      onResolved?.();
                    }}
                  >
                    Resolve
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}