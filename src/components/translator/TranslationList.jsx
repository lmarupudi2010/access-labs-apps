import React from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import RecordImage from "@/components/shared/RecordImage";
import TranslationStatusBadge from "@/components/translator/TranslationStatusBadge";

function when(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// One translation per row: which book, which language, and whether it still
// needs a human to read it.
export default function TranslationList({ rows, onOpen }) {
  return (
    <ul className="divide-y divide-border rounded-2xl border border-border bg-card overflow-hidden">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="h-14 w-11 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
            <RecordImage
              src={row.coverImageUrl}
              title={row.bookTitle}
              kind="cover"
              fit="contain"
              icon={BookOpen}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground leading-snug line-clamp-1">{row.bookTitle}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {row.languageLabel}
              {row.pageCount ? ` · ${row.pageCount} pages` : ""}
              {row.assigned_to_name ? ` · assigned to ${row.assigned_to_name}` : ""}
              {row.reviewer_name ? ` · reviewed by ${row.reviewer_name}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3 sm:justify-end">
            <TranslationStatusBadge status={row.status} />
            <span className="hidden text-xs text-muted-foreground sm:block">{when(row.updated_date)}</span>
            <Button size="sm" variant="outline" onClick={() => onOpen(row.id)}>
              Review <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}