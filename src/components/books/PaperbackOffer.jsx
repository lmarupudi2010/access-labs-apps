import React from "react";
import { Truck, Gift } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";

// The paperback offer, printed only when Access Labs Apps fulfils paperback
// orders itself. Paperbacks sell through Amazon today, so the switch in
// Admin > Site ("Direct paperback fulfilment", off by default) keeps this block
// off the page — a shipping promise we cannot honour is never shown.
export default function PaperbackOffer({ className = "" }) {
  const { setting } = useSiteSetting();
  if (!setting?.directPaperbackFulfilment) return null;

  return (
    <div className={`mt-4 rounded-2xl border border-border bg-secondary/40 p-4 ${className}`}>
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Truck className="h-4 w-4 text-primary" /> Free shipping on orders over $35
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-foreground">
        <Gift className="h-4 w-4 text-primary" /> Buy 3 paperbacks, get the 4th free
      </p>
    </div>
  );
}