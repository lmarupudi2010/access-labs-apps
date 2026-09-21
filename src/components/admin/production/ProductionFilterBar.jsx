import React from "react";
import { STAGES } from "@/lib/productionStages";

const STATUSES = ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"];
const SEVERITIES = ["Low", "Medium", "High"];

export default function ProductionFilterBar({ filters, onChange, seriesOptions, stageOptions }) {
  const set = (key, value) => onChange({ ...filters, [key]: value });
  const hasActive = filters.status || filters.stage || filters.series || filters.severity || filters.approvalReady;

  return (
    <div className="flex flex-wrap gap-3 items-center">
      <Select label="Status" value={filters.status} onChange={(v) => set("status", v)} options={STATUSES} />
      <Select label="Stage" value={filters.stage} onChange={(v) => set("stage", v)} options={stageOptions || STAGES} />
      <Select label="Series" value={filters.series} onChange={(v) => set("series", v)} options={seriesOptions || []} />
      <Select label="Severity" value={filters.severity} onChange={(v) => set("severity", v)} options={SEVERITIES} />
      <Select label="Approval Ready" value={filters.approvalReady} onChange={(v) => set("approvalReady", v)} options={["Yes", "No"]} />
      {hasActive && (
        <button onClick={() => onChange({})} className="text-sm font-semibold text-primary hover:underline ml-1">
          Clear
        </button>
      )}
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">{label}</span>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}