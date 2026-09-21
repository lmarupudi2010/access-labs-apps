import React from "react";

export default function IssueFilterBar({ severity, setSeverity, status, setStatus }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold text-muted-foreground">Filter:</span>
      <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-sm">
        <option value="All">All severities</option>
        <option value="Blocker">Blocker</option>
        <option value="Major">Major</option>
        <option value="Minor">Minor</option>
      </select>
      <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-sm">
        <option value="All">All statuses</option>
        <option value="Open">Open</option>
        <option value="Resolved">Resolved</option>
      </select>
    </div>
  );
}