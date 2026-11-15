import React from "react";
import { ExternalLink } from "lucide-react";
import useAmazonStore from "@/hooks/useAmazonStore";
import { amazonListing } from "@/lib/bookPricing";

// The one paperback line on a book page. Print editions are sold and shipped by
// Amazon, so the link opens the visitor's own store, built from the listing's
// ASIN, and carries a price only when this catalogue holds one for that store.
// With no Amazon listing the record has no paperback, and then there is no
// element at all, not a placeholder.
export default function AmazonPaperbackLine({ book, className = "" }) {
  const { storeKey } = useAmazonStore();
  const listing = amazonListing(book, storeKey);
  if (!listing.url) return null;

  return (
    <p className={className}>
      <a
        href={listing.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
      >
        Also in paperback on {listing.store.label}
        {listing.price ? ` — ${listing.price}` : ""} <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </p>
  );
}