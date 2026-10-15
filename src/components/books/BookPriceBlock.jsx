import React from "react";
import {
  isBookFree,
  digitalPrice,
  paperPrice,
  formatUsd,
  formatInr,
} from "@/lib/bookPricing";

// Shows a book's two formats and two currencies together:
//   Digital    $6.99  ₹50
//   Paperback  $9.99  ₹200
// `compact` is the two-line card variant; the default is the larger detail-page
// variant. Free books collapse to a single "Free" label.
export default function BookPriceBlock({ book, compact = false }) {
  if (isBookFree(book)) {
    return <span className="font-bold text-primary">Free</span>;
  }
  const d = digitalPrice(book);
  const p = paperPrice(book);

  if (compact) {
    return (
      <div className="flex flex-col gap-0.5 leading-tight">
        <span className="text-sm font-bold text-foreground">
          Digital {formatUsd(d.usd)} · {formatInr(d.inr)}
        </span>
        <span className="text-xs font-semibold text-muted-foreground">
          Paperback {formatUsd(p.usd)} · {formatInr(p.inr)}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2.5">
        <span className="text-sm font-semibold text-muted-foreground w-20">Digital</span>
        <span className="text-2xl font-extrabold text-foreground">{formatUsd(d.usd)}</span>
        <span className="text-sm font-semibold text-muted-foreground">{formatInr(d.inr)}</span>
      </div>
      <div className="flex items-baseline gap-2.5">
        <span className="text-sm font-semibold text-muted-foreground w-20">Paperback</span>
        <span className="text-2xl font-extrabold text-foreground">{formatUsd(p.usd)}</span>
        <span className="text-sm font-semibold text-muted-foreground">{formatInr(p.inr)}</span>
      </div>
    </div>
  );
}