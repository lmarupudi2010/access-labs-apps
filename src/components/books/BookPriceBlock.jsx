import React from "react";
import { isBookFree, digitalPrice, formatMoney, amazonListing } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import useAmazonStore from "@/hooks/useAmazonStore";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// Shows a book's formats in the one currency the visitor uses (₹ in India, $
// everywhere else). The digital figure comes from the book's own record, falling
// back to the standard $6.99.
//
// The paperback is sold and shipped by Amazon, so it is printed only for a book
// that really has an Amazon listing: the line names the store the button opens
// and carries a price only when we hold one for that store —
//   Paperback on Amazon.com — $9.99
//   Paperback on Amazon            (no price held for that store)
// A book with no Amazon listing shows no paperback price at all.
// `compact` is the two-line card variant; the default is the detail-page variant.
export default function BookPriceBlock({ book, compact = false }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const { storeKey } = useAmazonStore();
  const listing = amazonListing(book, storeKey);

  if (isBookFree(book)) {
    return <span className="font-bold text-primary">Free</span>;
  }

  if (storeBuild) {
    return <StoreBuildPriceNote />;
  }

  const digital = formatMoney(digitalPrice(book), currency);
  const paper = listing.url
    ? listing.price
      ? `Paperback on ${listing.store.label} — ${listing.price}`
      : "Paperback on Amazon"
    : null;

  if (compact) {
    return (
      <div className="flex flex-col gap-0.5 leading-tight">
        <span className="text-sm font-bold text-foreground">Digital {digital}</span>
        {paper && <span className="text-xs font-semibold text-muted-foreground">{paper}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2.5">
        <span className="text-sm font-semibold text-muted-foreground w-20">Digital</span>
        <span className="text-2xl font-extrabold text-foreground">{digital}</span>
      </div>
      {paper && (
        <div className="flex items-baseline gap-2.5">
          <span className="text-sm font-semibold text-muted-foreground">{paper}</span>
        </div>
      )}
    </div>
  );
}