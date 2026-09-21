import React from "react";
import { FileText, CheckCircle2, Circle } from "lucide-react";

export default function FilesPanel({ files }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h2 className="font-bold text-foreground mb-4 flex items-center gap-2">
        <FileText className="w-5 h-5 text-primary" /> Files ({files.length})
      </h2>
      {files.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No files uploaded.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="pb-2 pr-3 font-semibold">Type</th>
                <th className="pb-2 pr-3 font-semibold">Name</th>
                <th className="pb-2 pr-3 font-semibold">Version</th>
                <th className="pb-2 pr-3 font-semibold">Drive path</th>
                <th className="pb-2 pr-3 font-semibold">Uploaded</th>
                <th className="pb-2 font-semibold">Validated</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id} className="border-b border-border/50">
                  <td className="py-2 pr-3 font-medium text-foreground whitespace-nowrap">{f.file_type || "—"}</td>
                  <td className="py-2 pr-3 text-foreground whitespace-nowrap max-w-[200px] truncate">{f.file_name || "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap font-mono text-xs">{f.file_version || "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap text-xs max-w-[160px] truncate">{f.drive_path || "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap text-xs">
                    {f.uploaded_at ? new Date(f.uploaded_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="py-2 whitespace-nowrap">
                    {f.validated ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Circle className="w-4 h-4 text-muted-foreground/40" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}