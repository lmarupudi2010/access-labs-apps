import React from "react";
import { Download } from "lucide-react";

// How many times a printable has been downloaded. Shown only once the count is
// real social proof — at fifty downloads or more — and rendered as nothing at
// all below that, so a quiet sheet never advertises a low number.
export const DOWNLOAD_DISPLAY_THRESHOLD = 50;

export default function DownloadCount({ count, className = "" }) {
  const downloads = Number(count || 0);
  if (!Number.isFinite(downloads) || downloads < DOWNLOAD_DISPLAY_THRESHOLD) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground ${className}`}
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      {downloads.toLocaleString()} downloads
    </span>
  );
}