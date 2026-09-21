import React from "react";
import { statusBadgeClass } from "@/lib/productionStages";

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClass(status)}`}
    >
      {status || "Draft"}
    </span>
  );
}