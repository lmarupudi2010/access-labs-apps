import React from "react";
import { formatComparePrice, formatProductPrice, savingsLabel } from "@/lib/digitalProducts";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// Price for a paid product in the visitor's own currency — the record's stored rupee
// price in India when it has one, its USD price otherwise — with the "was" price struck
// through and a "Save" chip beside it. Every amount on the chip is in that one currency:
// an Indian visitor sees rupees throughout, never a dollar amount beside a rupee price.
export default function DigitalPriceChip({ product, size = "card" }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const label = formatProductPrice(product, currency);
  // A store build quotes no price: the item is part of the membership.
  if (storeBuild) return label ? <StoreBuildPriceNote compact /> : null;
  if (!label) return null;
  const compare = formatComparePrice(product, currency);
  const save = savingsLabel(product, currency);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={size === "lg" ? "text-3xl font-extrabold text-primary" : "text-xl font-extrabold text-primary"}>
        {label}
      </span>
      {compare && (
        <span className="text-sm text-muted-foreground line-through">{compare}</span>
      )}
      {save && (
        <span className="px-2 py-0.5 rounded-full bg-coral/10 text-coral text-xs font-bold">
          Save {save}
        </span>
      )}
    </div>
  );
}