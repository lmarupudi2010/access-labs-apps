import React, { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";

// One asset on a safety printable — a PDF variant or the preview image.
// Uploads go to public storage (these files are meant to be downloaded) and the
// record is updated in place; writes are admin-only at the server.
export default function AssetUpload({ record, field, label, hint, accept = "application/pdf", count = 0, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = record[field] || "";

  const upload = async (file) => {
    setError("");
    if (accept === "application/pdf" && file.type !== "application/pdf") {
      setError("Please choose a PDF file.");
      return;
    }
    if (accept !== "application/pdf" && !file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setBusy(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      const updated = await base44.entities.SafetyPrintable.update(record.id, { [field]: file_url });
      onSaved(updated);
    } catch {
      setError("That upload didn't go through. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 py-2.5 border-b border-border last:border-b-0">
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-foreground">{label}</div>
        <div className="text-xs text-muted-foreground">
          {hint || (url ? "File uploaded" : "No file yet")}
          {count > 0 ? ` · ${count} download${count === 1 ? "" : "s"}` : ""}
        </div>
      </div>
      <label
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
          url
            ? "bg-muted text-foreground hover:bg-muted/70"
            : "bg-primary text-primary-foreground hover:bg-primary/90"
        }`}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {busy ? "Uploading…" : url ? "Replace" : "Upload"}
        <input
          type="file"
          accept={accept}
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
      </label>
      {error ? <span className="w-full text-xs text-destructive">{error}</span> : null}
    </div>
  );
}