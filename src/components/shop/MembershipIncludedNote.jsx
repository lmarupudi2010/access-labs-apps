import React from "react";
import { Check } from "lucide-react";

// The one line that tells a buyer they need not pay twice. Rendered on every
// paid product the membership already unlocks.
export default function MembershipIncludedNote({ className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-[11px] font-bold ${className}`}
    >
      <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
      Included in Access Labs Family
    </span>
  );
}