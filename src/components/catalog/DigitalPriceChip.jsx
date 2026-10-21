import React from "react";
import { formatUsd, savings } from "@/lib/digitalProducts";

// Price for a paid product: "$21.99", with the "was" price struck through and
// a "Save $X" chip beside it when compare_at_usd is set.
export default function DigitalPriceChip({ product, size = "card" }) {
  const price = Number(product?.price_usd);
  if (!Number.isFinite(price)) return null;
  const compare = Number(product?.compare_at_usd);
  const save = savings(product);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={size === "lg" ? "text-3xl font-extrabold text-primary" : "text-xl font-extrabold text-primary"}>
        {formatUsd(price)}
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