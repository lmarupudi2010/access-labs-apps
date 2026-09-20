import React, { useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

// Public avatar upload via the client-callable UploadPublicFile integration.
// Returns the resulting file_url to the parent through onChange.
export default function AvatarUploader({ value, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr("");
    try {
      const res = await base44.integrations.Core.UploadPublicFile({ file });
      onChange?.(res?.file_url || "");
    } catch {
      setErr("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="w-20 h-20 rounded-full overflow-hidden bg-muted flex items-center justify-center border border-border shrink-0">
        {value ? (
          <Image src={value} alt="Avatar" className="w-full h-full" fittingType="fill" />
        ) : (
          <Camera className="w-7 h-7 text-muted-foreground/50" />
        )}
      </div>
      <div>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-muted text-foreground text-sm font-semibold cursor-pointer hover:bg-muted/70 transition-colors">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
          {uploading ? "Uploading…" : "Choose photo"}
          <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={uploading} />
        </label>
        {err && <p className="text-xs text-destructive mt-1">{err}</p>}
        {value && (
          <button type="button" onClick={() => onChange("")} className="block text-xs text-muted-foreground hover:text-foreground mt-1">
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}