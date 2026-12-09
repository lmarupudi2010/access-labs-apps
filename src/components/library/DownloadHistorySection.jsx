import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import { listUserPrintables, openStoredPdf } from "@/lib/userPrintables";

function dateText(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// The sheets this family filled in and saved, newest first, with a fresh
// download link for any sheet whose PDF was already made.
export default function DownloadHistorySection({ userId }) {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!userId) return undefined;
    listUserPrintables(userId).then((items) => {
      if (!cancelled) setRows(items);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (rows === null) return <p className="text-sm text-muted-foreground">Loading your downloads…</p>;

  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Fill in a printable and save it to your profile to see it here.{" "}
        <Link to="/free-unpaid-printables" className="font-semibold text-primary hover:underline">
          Browse printables
        </Link>
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => (
        <li
          key={row.id}
          className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
        >
          <span className="w-10 h-10 shrink-0 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
            <FileText className="w-5 h-5" strokeWidth={1.7} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground leading-snug line-clamp-1">
              {row.source_title || "Printable sheet"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {row.status === "saved" ? "Saved" : "Draft"}
              {dateText(row.updated_date) ? ` · ${dateText(row.updated_date)}` : ""}
            </p>
          </div>
          {row.pdf_url ? (
            <button
              type="button"
              onClick={() => openStoredPdf(row.pdf_url)}
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              <Download className="w-4 h-4" /> Download
            </button>
          ) : (
            <Link
              to={`/fill-printable/${row.source_id}`}
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
            >
              Open sheet
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}