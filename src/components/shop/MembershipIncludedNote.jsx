import React from "react";
import { Check } from "lucide-react";

// The one line that tells a buyer they need not pay twice. Rendered on every
// paid product a plan already unlocks: an eBook or a collection of stories is
// Reader, a printable pack, kit or bundle is Family Plus. One label per product,
// never both.
export default function MembershipIncludedNote({ label = "Included in Reader", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-[11px] font-bold ${className}`}
    >
      <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
      {label}
    </span>
  );
}