import React from "react";
import { Link } from "react-router-dom";

const VERSION_FIELDS = [
  { key: "cover_version", label: "Cov" },
  { key: "interior_version", label: "Int" },
  { key: "audio_version", label: "Aud" },
  { key: "timing_version", label: "Tim" },
  { key: "qa_version", label: "QA" },
];

function statusClass(s) {
  switch (s) {
    case "Approved": return "bg-emerald-100 text-emerald-700";
    case "Under Review": return "bg-amber-100 text-amber-700";
    case "Needs Fixes": return "bg-red-100 text-red-700";
    case "Uploaded": return "bg-blue-100 text-blue-700";
    case "Archived": return "bg-zinc-100 text-zinc-500";
    default: return "bg-muted text-muted-foreground";
  }
}

export default function AllBooksTable({ books }) {
  if (!books || books.length === 0) {
    return <p className="text-sm text-muted-foreground italic">No books.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            <th className="text-left px-3 py-2 font-semibold">Title</th>
            <th className="text-left px-3 py-2 font-semibold">Status</th>
            {VERSION_FIELDS.map((v) => (
              <th key={v.key} className="text-left px-3 py-2 font-semibold">{v.label}</th>
            ))}
            <th className="text-left px-3 py-2 font-semibold">Missing files</th>
            <th className="text-left px-3 py-2 font-semibold">Blocking</th>
            <th className="text-left px-3 py-2 font-semibold">Ready</th>
          </tr>
        </thead>
        <tbody>
          {books.map((b) => {
            const blocking = b.blocking_issues > 0;
            return (
              <tr key={b.id} className="border-t border-border hover:bg-muted/30">
                <td className="px-3 py-2">
                  <Link to={`/Admin/Production/${b.book_id}`} className="font-semibold text-primary hover:underline">
                    {b.title || b.book_id}
                  </Link>
                  <div className="text-[11px] text-muted-foreground">{b.drive_folder || b.book_id}</div>
                </td>
                <td className="px-3 py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-md ${statusClass(b.status)}`}>{b.status}</span>
                </td>
                {VERSION_FIELDS.map((v) => (
                  <td key={v.key} className={`px-3 py-2 text-xs ${blocking ? "text-red-700 font-semibold" : ""}`}>
                    {b[v.key] || "—"}
                  </td>
                ))}
                <td className="px-3 py-2 text-xs text-red-700">{b.missing_files || "—"}</td>
                <td className="px-3 py-2 text-xs">
                  {blocking ? <span className="text-red-700 font-bold">{b.blocking_issues}</span> : "0"}
                </td>
                <td className="px-3 py-2 text-xs">
                  {b.approval_ready ? <span className="text-emerald-700 font-bold">Yes</span> : "No"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}