import React from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";

const STATUS = {
  queued: { label: "Queued", cls: "bg-muted text-muted-foreground" },
  uploading: { label: "Uploading…", cls: "bg-muted text-muted-foreground" },
  extracting: { label: "Extracting pages…", cls: "bg-muted text-muted-foreground" },
  review: { label: "Imported · review", cls: "bg-amber-100 text-amber-800" },
  published: { label: "Published", cls: "bg-primary/10 text-primary" },
  failed: { label: "Failed", cls: "bg-destructive/10 text-destructive" },
};

// One PDF in a mass intake batch: its title (editable until the batch starts),
// its file and page count, its status, and the actions that belong to that
// status — publish a finished import, open it for review, or remove it.
export default function MassIntakeRow({ row, onTitleChange, onRemove, onPublish, disabled }) {
  const meta = STATUS[row.status] || STATUS.queued;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <Input
          value={row.title}
          onChange={(e) => onTitleChange(e.target.value)}
          disabled={disabled || row.status !== "queued"}
          className="h-9"
          aria-label={`Title for ${row.file.name}`}
        />
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {row.file.name} · {(row.file.size / 1024 / 1024).toFixed(1)} MB
          {row.pages ? ` · ${row.pages} pages` : ""}
        </p>
        {row.error && <p className="mt-1 text-xs text-destructive">{row.error}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${meta.cls}`}>
          {meta.label}
        </span>
        {row.status === "review" && (
          <button
            type="button"
            onClick={onPublish}
            disabled={disabled}
            className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
          >
            Publish
          </button>
        )}
        {row.bookId && (
          <Link
            to={`/admin/pdfreview/${row.bookId}`}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Review
          </Link>
        )}
        {row.status === "queued" && (
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}