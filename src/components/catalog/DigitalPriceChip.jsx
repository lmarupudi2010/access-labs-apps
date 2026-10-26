import React from "react";
import { formatProductPrice, formatUsd, savings } from "@/lib/digitalProducts";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";

// Price for a paid product in the visitor's own currency — the record's stored rupee
// price in India when it has one, its USD price otherwise — with the "was" price struck
// through and a "Save $X" chip beside it when compare_at_usd is set.
export default function DigitalPriceChip({ product, size = "card" }) {
  const currency = useVisitorCurrency();
  const price = Number(product?.price_usd);
  const label = formatProductPrice(product, currency);
  if (!label) return null;
  const compare = Number(product?.compare_at_usd);
  const save = savings(product);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={size === "lg" ? "text-3xl font-extrabold text-primary" : "text-xl font-extrabold text-primary"}>
        {label}
      </span>
      {Number.isFinite(compare) && compare > price && (
        <span className="text-sm text-muted-foreground line-through">{formatUsd(compare)}</span>
      )}
      {save && (
        <span className="px-2 py-0.5 rounded-full bg-coral/10 text-coral text-xs font-bold">
          Save {formatUsd(save)}
        </span>
      )}
    </div>
  );
}