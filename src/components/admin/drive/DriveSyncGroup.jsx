import React from "react";
import { FileText, Image as ImageIcon, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function DriveSyncGroup({ group, books, choice, onChange }) {
  const assigned = choice?.bookId ?? group.matchedBookId ?? "";
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold truncate">{group.title}</div>
          <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 mt-1">
            <span className="inline-flex items-center gap-1">
              <FileText className="w-3 h-3" /> {group.interior?.name || "no interior PDF"}
            </span>
            <span className="inline-flex items-center gap-1">
              <ImageIcon className="w-3 h-3" /> {group.cover?.name || "no cover PDF"}
            </span>
          </div>
        </div>
        <input
          type="checkbox"
          checked={!!choice?.selected}
          onChange={(e) => onChange({ selected: e.target.checked })}
          className="mt-1 w-5 h-5 accent-primary"
          aria-label={`Select ${group.title}`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={assigned}
          onChange={(e) => onChange({ bookId: e.target.value })}
          className="h-9 rounded-lg border border-input bg-background px-2 text-sm flex-1 min-w-[200px]"
        >
          <option value="">Create new book</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
        {group.alreadyImported && (
          <label className="flex items-center gap-1.5 text-xs text-amber-600">
            <input
              type="checkbox"
              checked={!!choice?.reimport}
              onChange={(e) => onChange({ reimport: e.target.checked })}
              className="w-4 h-4 accent-primary"
            />
            Re-import
          </label>
        )}
      </div>
      <div className="text-xs">
        {group.matchedTitle ? (
          <span className="inline-flex items-center gap-1 text-emerald-600">
            <CheckCircle2 className="w-3 h-3" /> Matched: {group.matchedTitle}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-amber-600">
            <AlertTriangle className="w-3 h-3" /> No match — assign or create new
          </span>
        )}
        {group.alreadyImported && (
          <span className="ml-2 text-muted-foreground">(already imported)</span>
        )}
      </div>
    </div>
  );
}