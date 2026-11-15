import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import CoverRow from "@/components/admin/covers/CoverRow";
import { Loader2 } from "lucide-react";

// Admin → Covers to replace. Every book whose cover artwork prints an author
// name that is not the one on its record. Uploading a new cover on a row writes
// it to the book record (and to the hero carousel), and that row then leaves
// this list. The images themselves are never edited.
export default function AdminCovers() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    base44.entities.CoverToReplace.list("-created_date", 500).then((records) => {
      if (!alive) return;
      setRows((records || []).filter((row) => !row.resolvedAt).sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""))));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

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
        These covers print an author name that is not the name on the book's record. Upload the
        corrected artwork on a row and it replaces the cover on the book record — cards, the book
        page, the hero carousel and the share image all follow — and the row leaves this list.
      </p>
      <p className="mt-3 text-sm font-semibold text-foreground">
        {rows.length} {rows.length === 1 ? "book" : "books"} on this list
      </p>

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