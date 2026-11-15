import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import CoverRow from "@/components/admin/covers/CoverRow";
import DriveCoverSync from "@/components/admin/covers/DriveCoverSync";
import CoverChecklistPdfButton from "@/components/admin/covers/CoverChecklistPdfButton";
import { Loader2 } from "lucide-react";

// Admin → Covers to replace. Every book whose cover artwork prints an author
// name that is not the one on its record. The corrected covers arrive two ways:
// pulled straight from Google Drive in one go (the batch button), or uploaded on
// a single row. Either way the new image is written to the book record (and to
// the hero carousel), and that row then leaves this list. The images themselves
// are never edited.
export default function AdminCovers() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    return base44.entities.CoverToReplace.list("-created_date", 500).then((records) => {
      setRows(
        (records || [])
          .filter((row) => !row.resolvedAt)
          .sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")))
      );
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    let alive = true;
    load().catch(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [load]);

  const removeRow = (id) => setRows((current) => current.filter((row) => row.id !== id));

  if (loading) {
    return (
      <div className="p-8 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading covers…
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-extrabold text-foreground">Covers to replace</h1>
      <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
        These covers print an author name that is not the name on the book's record. Pull the
        corrected artwork from Google Drive in one go, or upload it on a single row — either way it
        replaces the cover on the book record, so cards, the book page, the hero carousel and the
        share image all follow, and the row leaves this list.
      </p>

      <DriveCoverSync onChanged={load} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground">
          {rows.length} {rows.length === 1 ? "book" : "books"} on this list
        </p>
        <CoverChecklistPdfButton rows={rows} />
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 text-muted-foreground">No covers need replacing.</p>
      ) : (
        <div className="mt-6 rounded-2xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-3 pl-4 pr-3 font-semibold">Cover</th>
                <th className="py-3 pr-3 font-semibold">Book</th>
                <th className="py-3 pr-3 font-semibold">Printed on the cover</th>
                <th className="py-3 pr-3 font-semibold">Name on the record</th>
                <th className="py-3 pr-4 font-semibold text-right">Replace</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <CoverRow key={row.id} row={row} onReplaced={removeRow} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}