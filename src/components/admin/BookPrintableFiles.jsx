import React, { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { columnForPrintable } from "@/lib/freePrintableColumns";

// The PDFs published for one book, listed inside the book editor so the
// printables shelf can be set per file without any code. Each switch writes
// straight to its Printable record; the book itself is not saved by this panel.
export default function BookPrintableFiles({ bookId }) {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    base44.entities.Printable
      .filter({ related_book: bookId }, { sort: "sortOrder", limit: 50 })
      .then((page) => {
        if (!cancelled) setRows(page.items || []);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [bookId]);

  const setFlag = async (row, value) => {
    const previous = row.show_on_printables_shelf;
    setRows((list) => list.map((r) => (r.id === row.id ? { ...r, show_on_printables_shelf: value } : r)));
    try {
      await base44.entities.Printable.update(row.id, { show_on_printables_shelf: value });
      toast({ title: value ? "Added to the shelf" : "Removed from the shelf", description: row.title });
    } catch (e) {
      setRows((list) => list.map((r) => (r.id === row.id ? { ...r, show_on_printables_shelf: previous } : r)));
      toast({ title: "Could not save", description: e.message, variant: "destructive" });
    }
  };

  if (loading) return null;
  if (!rows.length) return null;

  return (
    <div className="mt-2 rounded-xl border border-border bg-muted/30 p-4">
      <h3 className="text-sm font-bold text-foreground">PDF files for this book</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        One card per book appears on the Free Unpaid Printables shelf: the guide first, then the worksheets.
      </p>
      <ul className="mt-3 space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-3">
            <span className="flex min-w-0 items-start gap-2 text-sm text-foreground">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block truncate">{row.title}</span>
                {!row.isPublished && (
                  <span className="text-xs text-muted-foreground">Unpublished</span>
                )}
              </span>
            </span>
            {columnForPrintable(row) ? (
              <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-foreground">
                Show on printables shelf
                <Switch
                  checked={row.show_on_printables_shelf === true}
                  onCheckedChange={(value) => setFlag(row, value)}
                  aria-label={`Show ${row.title} on the printables shelf`}
                />
              </label>
            ) : (
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                Kept with the book
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}