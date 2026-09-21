import React from "react";
import { CheckCircle2, XCircle, AlertTriangle, FolderOpen, FileText } from "lucide-react";
import { INTAKE_FOLDERS } from "@/lib/productionStages";

// One intake package card: shows the six-folder structure, file presence,
// parsed versions, and validation flags (missing folders/files, version
// mismatch, audio README substitute).
export default function DriveSyncGroup({ group, books, choice, onChange }) {
  const assigned = choice?.bookId ?? group.matchedBookId ?? "";
  const valid =
    group.missingFolders.length === 0 &&
    group.missingFiles.length === 0 &&
    group.versionMatch;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold truncate">{group.titleId}</div>
          <div className="text-xs text-muted-foreground truncate">{group.title}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {valid ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> Package OK
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
              <AlertTriangle className="w-4 h-4" /> Needs fixes
            </span>
          )}
          <input
            type="checkbox"
            checked={!!choice?.selected}
            onChange={(e) => onChange({ selected: e.target.checked })}
            className="w-5 h-5 accent-primary"
            aria-label={`Select ${group.titleId}`}
          />
        </div>
      </div>

      {/* Six-folder structure */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {INTAKE_FOLDERS.map((f) => {
          const files = group.folders[f.key] || [];
          const empty = files.length === 0;
          return (
            <div key={f.key} className={`rounded-lg border p-2 text-xs ${empty ? "border-destructive/30 bg-destructive/5" : "border-border bg-muted/30"}`}>
              <div className="flex items-center gap-1.5 font-semibold mb-1">
                {empty ? <XCircle className="w-3.5 h-3.5 text-destructive" /> : <FolderOpen className="w-3.5 h-3.5 text-primary" />}
                {f.key}
              </div>
              {empty ? (
                <div className="text-muted-foreground">Missing folder</div>
              ) : (
                <ul className="space-y-0.5">
                  {f.files.map((req) => {
                    const found = files.find((file) => file.name.toLowerCase().startsWith(req.toLowerCase()));
                    const readme = f.allowReadmeSubstitute && !found && files.some((file) => /readme/i.test(file.name));
                    return (
                      <li key={req} className="flex items-center gap-1">
                        {found ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        ) : readme ? (
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                        ) : (
                          <XCircle className="w-3 h-3 text-destructive" />
                        )}
                        <span className="truncate">{req}</span>
                        {found?.version && <span className="ml-auto text-muted-foreground">{found.version}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Validation flags */}
      {(group.missingFolders.length > 0 || group.missingFiles.length > 0 || !group.versionMatch || group.audioSubstitute) && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs text-amber-800 space-y-0.5">
          {group.missingFolders.map((fk) => (
            <div key={fk} className="flex items-center gap-1"><XCircle className="w-3 h-3" /> Missing folder: {fk}</div>
          ))}
          {group.missingFiles.map((mf) => (
            <div key={mf} className="flex items-center gap-1"><XCircle className="w-3 h-3" /> Missing file: {mf}</div>
          ))}
          {!group.versionMatch && (
            <div className="flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Version mismatch: {Object.entries(group.versions).map(([k, v]) => `${k}=${v}`).join(", ")}</div>
          )}
          {group.audioSubstitute && (
            <div className="flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Narration_Master substituted by Audio README (TTS title)</div>
          )}
        </div>
      )}

      {/* Book assignment */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={assigned}
          onChange={(e) => onChange({ bookId: e.target.value })}
          className="h-9 rounded-lg border border-input bg-background px-2 text-sm flex-1 min-w-[200px]"
        >
          <option value="">Create new book</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>{b.title}</option>
          ))}
        </select>
        {group.matchedTitle && (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
            <CheckCircle2 className="w-3 h-3" /> Matched: {group.matchedTitle}
          </span>
        )}
      </div>
    </div>
  );
}