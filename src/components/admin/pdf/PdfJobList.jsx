import React from "react";
import { Link } from "react-router-dom";

const STATUS_STYLE = {
  queued: "bg-muted text-muted-foreground",
  processing: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
};

export default function PdfJobList({ jobs, books }) {
  if (!jobs.length) return null;
  const bookById = Object.fromEntries((books || []).map((b) => [b.id, b]));
  return (
    <div className="space-y-2">
      {jobs.map((j) => {
        const book = bookById[j.bookId];
        return (
          <div
            key={j.id}
            className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card"
          >
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{j.fileName || "Untitled PDF"}</div>
              <div className="text-xs text-muted-foreground truncate">
                {book?.title || "—"} · {j.totalPagesDetected || 0} pages
                {j.errorMessage ? ` · ${j.errorMessage}` : ""}
              </div>
            </div>
            <span
              className={`text-xs px-2 py-1 rounded-full font-medium shrink-0 ${
                STATUS_STYLE[j.status] || ""
              }`}
            >
              {j.status}
            </span>
            {j.status === "completed" && book && (
              <Link
                to={`/Admin/PdfReview/${book.id}`}
                className="text-xs text-primary font-medium hover:underline shrink-0"
              >
                Review →
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}