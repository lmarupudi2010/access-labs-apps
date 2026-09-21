import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, AlertCircle } from "lucide-react";

export default function FilesByBook({ files, booksById }) {
  const grouped = useMemo(() => {
    const map = {};
    for (const f of files || []) {
      (map[f.book_id] = map[f.book_id] || []).push(f);
    }
    return map;
  }, [files]);

  const ids = Object.keys(grouped);
  if (ids.length === 0) return <p className="text-sm text-muted-foreground italic">No files.</p>;

  return (
    <div className="space-y-4">
      {ids.map((id) => {
        const book = booksById[id];
        return (
          <div key={id} className="rounded-xl border border-border bg-card p-4">
            <Link
              to={`/Admin/Production/${book?.book_id || ""}`}
              className="font-bold text-sm text-primary hover:underline"
            >
              {book?.title || book?.book_id || id}
            </Link>
            <div className="mt-2 space-y-1">
              {grouped[id].map((f) => (
                <div key={f.id} className="flex items-center gap-2 text-xs">
                  {f.validated ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  )}
                  <span className="font-mono text-[11px] bg-muted px-1.5 py-0.5 rounded">{f.file_type}</span>
                  <span className="truncate">{f.file_name}</span>
                  <span className="text-muted-foreground shrink-0">{f.file_version || "—"}</span>
                  {f.notes && <span className="text-red-600 text-[10px] truncate">{f.notes}</span>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}