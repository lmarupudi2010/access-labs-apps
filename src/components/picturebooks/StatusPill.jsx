import React from "react";
import { STATUS_STYLES } from "@/lib/pictureBooks";

// One status badge, used by the editor list, the title header and the archive.
export default function StatusPill({ status, className = "" }) {
  const key = String(status || "draft").toLowerCase();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${
        STATUS_STYLES[key] || STATUS_STYLES.draft
      } ${className}`}
    >
      {key}
    </span>
  );
}