import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Loader2, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { deleteUserPrintable, exportFilledPdf, openStoredPdf } from "@/lib/userPrintables";
import { allFields, filledFieldCount } from "@/lib/printableFill";

// One saved sheet on the dashboard: how much of it is filled in, a download
// that always reflects the saved entries (the PDF is rebuilt and kept in
// private storage), and edit / delete.
export default function PrintableSheetRow({ item, form, onDeleted }) {
  const { toast } = useToast();
  const [row, setRow] = useState(item);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const total = form ? allFields(form).length : 0;
  const filled = form ? filledFieldCount(form, row.filled_data) : 0;
  const canDownload = Boolean(form || row.pdf_url);
  const editHref = `/fill-printable/${row.source_id}${
    row.source_type === "printable" ? "?kind=printable" : ""
  }`;

  const handleDownload = async () => {
    setBusy(true);
    try {
      if (form) {
        // Build from the family's saved entries so the sheet is always current.
        setRow(await exportFilledPdf({ form, entries: row.filled_data, record: row }));
      } else if (row.pdf_url) {
        // The sheet's original product is gone — fall back to the stored copy.
        await openStoredPdf(row.pdf_url);
      }
    } catch {
      toast({
        title: "We couldn't build that PDF just now",
        description: "Open the sheet and download it from there.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteUserPrintable(row.id);
      onDeleted();
      toast({ title: "Removed from your printables" });
    } catch {
      toast({ title: "We couldn't delete that just now", variant: "destructive" });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-card border border-border">
      {/* On phones the title takes its own line so it never collapses to an
          ellipsis beside the actions. */}
      <div className="flex-1 min-w-0 basis-full sm:basis-auto">
        <h3 className="font-bold text-foreground truncate">{row.source_title || "Printable"}</h3>
        <p className="text-xs text-muted-foreground">
          Saved{" "}
          {new Date(row.updated_date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          {total > 0 ? ` · ${filled} of ${total} filled` : ""}
        </p>
        {total > 0 && (
          <div className="mt-2 h-1.5 w-full max-w-xs rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-accent rounded-full"
              style={{ width: `${Math.round((filled / total) * 100)}%` }}
            />
          </div>
        )}
      </div>

      {confirming ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Delete this sheet?</span>
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            className="px-3 py-2 rounded-xl bg-destructive text-destructive-foreground text-sm font-semibold hover:bg-destructive/90 disabled:opacity-60 transition-colors"
          >
            Yes, delete
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="px-3 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Link
            to={editHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
          >
            <Pencil className="w-4 h-4" /> Edit
          </Link>
          {canDownload && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-coral text-coral-foreground text-sm font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Download
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${row.source_title || "sheet"}`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-muted text-muted-foreground hover:text-destructive hover:bg-muted/70 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}