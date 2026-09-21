import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SEVERITY_META } from "@/lib/productionStages";

// Issues table with inline owner / due-date / approval-date editing and
// resolve. Shows the intake-convention fields title_id, missing_item, and
// mismatch_type alongside severity, location, and correction notes.
export default function IssueTable({ issues, onResolved, onUpdated }) {
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState({});

  if (!issues || issues.length === 0) {
    return <p className="text-sm text-muted-foreground">No issues recorded.</p>;
  }

  const startEdit = (iss) => {
    setEditId(iss.id);
    setDraft({ owner: iss.owner || "", dueDate: (iss.dueDate || "").slice(0, 10), approvalDate: (iss.approvalDate || "").slice(0, 10) });
  };
  const saveEdit = async (iss) => {
    await base44.entities.ProductionIssue.update(iss.id, {
      owner: draft.owner,
      dueDate: draft.dueDate || null,
      approvalDate: draft.approvalDate || null,
    });
    setEditId(null);
    onUpdated?.();
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground border-b border-border">
            <th className="py-2 pr-3">Severity</th>
            <th className="py-2 pr-3">Title ID</th>
            <th className="py-2 pr-3">Missing item</th>
            <th className="py-2 pr-3">Mismatch</th>
            <th className="py-2 pr-3">Page/Location</th>
            <th className="py-2 pr-3">Description</th>
            <th className="py-2 pr-3">Owner</th>
            <th className="py-2 pr-3">Due</th>
            <th className="py-2 pr-3">Approval</th>
            <th className="py-2 pr-3">Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {issues.map((i) => (
            <tr key={i.id} className="border-b border-border/60 align-top">
              <td className="py-2 pr-3 font-semibold" style={{ color: SEVERITY_META[i.severity]?.color }}>{i.severity}</td>
              <td className="py-2 pr-3 whitespace-nowrap text-xs text-muted-foreground">{i.title_id || "—"}</td>
              <td className="py-2 pr-3 whitespace-nowrap text-xs">{i.missing_item || "—"}</td>
              <td className="py-2 pr-3 whitespace-nowrap text-xs">{i.mismatch_type || "—"}</td>
              <td className="py-2 pr-3 whitespace-nowrap">{i.location}</td>
              <td className="py-2 pr-3 max-w-xs">
                {i.description}
                {i.recommended_correction && <div className="text-xs text-muted-foreground">{i.recommended_correction}</div>}
              </td>
              {editId === i.id ? (
                <>
                  <td className="py-1 pr-3"><Input value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} className="h-8 w-28" /></td>
                  <td className="py-1 pr-3"><Input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className="h-8 w-32" /></td>
                  <td className="py-1 pr-3"><Input type="date" value={draft.approvalDate} onChange={(e) => setDraft({ ...draft, approvalDate: e.target.value })} className="h-8 w-32" /></td>
                </>
              ) : (
                <>
                  <td className="py-2 pr-3">{i.owner || "—"}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{i.dueDate ? i.dueDate.slice(0, 10) : "—"}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{i.approvalDate ? i.approvalDate.slice(0, 10) : "—"}</td>
                </>
              )}
              <td className="py-2 pr-3">
                {i.status === "Resolved" ? <span className="text-emerald-600">Resolved</span> : <span className="text-amber-600">Open</span>}
              </td>
              <td className="py-2 pr-3 whitespace-nowrap">
                {editId === i.id ? (
                  <Button size="sm" className="h-7 text-xs" onClick={() => saveEdit(i)}>Save</Button>
                ) : (
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => startEdit(i)}>Edit</Button>
                    {i.status === "Open" && (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={async () => {
                        await base44.entities.ProductionIssue.update(i.id, { status: "Resolved", resolved_date: new Date().toISOString(), approvalDate: new Date().toISOString().slice(0, 10) });
                        onResolved?.();
                      }}>Resolve</Button>
                    )}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}