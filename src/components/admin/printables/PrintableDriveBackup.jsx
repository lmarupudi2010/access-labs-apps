import React, { useState } from "react";
import { CloudUpload, Loader2, Check, AlertTriangle } from "lucide-react";
import { base44 } from "@/api/base44Client";

// The Drive backup state of one printable, and the way to retry it.
//
// A sheet is backed up when the backup function has stored its Drive file id and
// the time it ran. Anything else — no backup at all, or an older record that has
// a file id but no time — shows the retry action. A sheet with no PDF yet cannot
// be backed up, so it says so instead of offering a button that would skip.

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PrintableDriveBackup({ printable }) {
  const [backup, setBackup] = useState({
    fileId: printable.drive_file_id || null,
    at: printable.drive_backed_up_at || null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const retry = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("backupPrintableToDrive", { printableId: printable.id });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      if (data.status === "skipped" && data.reason === "no_file") {
        throw new Error("This sheet has no PDF file to back up yet.");
      }
      // "already_backed_up" means Drive already holds this sheet: show the time
      // it was stored rather than pretending a new copy was made.
      if (data.status === "skipped" && data.reason === "already_backed_up") {
        setBackup({ fileId: data.fileId, at: backup.at });
        return;
      }
      setBackup({ fileId: data.fileId, at: data.backedUpAt || new Date().toISOString() });
    } catch (e) {
      setError(e.message || "The backup could not be made just now.");
    } finally {
      setBusy(false);
    }
  };

  const backedUp = !!backup.fileId;

  return (
    <div className="min-w-[190px] space-y-1.5">
      {backedUp ? (
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Check className="h-3.5 w-3.5" />
          {backup.at ? formatWhen(backup.at) : "Backed up"}
        </p>
      ) : (
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <AlertTriangle className="h-3.5 w-3.5" /> No Drive backup
        </p>
      )}

      {!backedUp &&
        (printable.downloadUrl ? (
          <button
            type="button"
            onClick={retry}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
            {busy ? "Backing up…" : "Retry backup"}
          </button>
        ) : (
          <p className="text-xs text-muted-foreground/70">No PDF file yet</p>
        ))}

      {error && <p className="text-xs font-semibold text-destructive">{error}</p>}
    </div>
  );
}