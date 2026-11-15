import React from "react";
import { isBookFree, digitalPrice, paperPrice, formatMoney } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// Shows a book's two formats in the one currency the visitor uses (₹ in India,
// $ everywhere else). Each figure comes from the book's own record — its digital and
// paperback USD/INR price fields — and falls back to the standard price when a field
// is empty:
//   Digital    $6.99
//   Paperback  $9.99
// `compact` is the two-line card variant; the default is the larger detail-page
// variant. Free books collapse to a single "Free" label.
export default function BookPriceBlock({ book, compact = false }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();

  if (isBookFree(book)) {
    return <span className="font-bold text-primary">Free</span>;
  }

  if (storeBuild) {
    return <StoreBuildPriceNote />;
  }

  const digital = formatMoney(digitalPrice(book), currency);
  const paper = formatMoney(paperPrice(book), currency);

  if (compact) {
    return (
      <div className="flex flex-col gap-0.5 leading-tight">
        <span className="text-sm font-bold text-foreground">Digital {digital}</span>
        <span className="text-xs font-semibold text-muted-foreground">Paperback {paper}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2.5">
        <span className="text-sm font-semibold text-muted-foreground w-20">Digital</span>
        <span className="text-2xl font-extrabold text-foreground">{digital}</span>
      </div>
      <div className="flex items-baseline gap-2.5">
        <span className="text-sm font-semibold text-muted-foreground w-20">Paperback</span>
        <span className="text-2xl font-extrabold text-foreground">{paper}</span>
      </div>
    </div>
  );
}