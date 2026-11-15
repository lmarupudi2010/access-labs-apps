import React from "react";
import { ExternalLink } from "lucide-react";
import useAmazonStore from "@/hooks/useAmazonStore";
import { amazonListing } from "@/lib/bookPricing";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

function amazonSearchUrl(book) {
  const query = [book?.title, book?.author].filter(Boolean).join(" ").trim();
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
}

// The paperback action for a book: the book's own Amazon listing, opened in the
// visitor's own store, otherwise an Amazon search for "title author" when the
// caller asks for the fallback. A price is printed only when this catalogue holds
// one for the store the link opens, so the two never disagree.
export default function PaperbackButton({ book, withPrice = false, always = false, className }) {
  const storeBuild = useStoreBuild();
  const { storeKey } = useAmazonStore();
  const listing = amazonListing(book, storeKey);
  // A store build shows no outward retail link at all.
  if (storeBuild) return null;
  if (!listing.url && !always) return null;

  return (
    <a
      href={listing.url || amazonSearchUrl(book)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {listing.url ? `Buy the paperback on ${listing.store.label}` : "Buy the paperback"}
      {withPrice && listing.price ? ` — ${listing.price}` : ""}
      <ExternalLink className="w-4 h-4" />
    </a>
  );
}