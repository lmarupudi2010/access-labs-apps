import React from "react";
import { ExternalLink } from "lucide-react";
import { amazonMarketplace, paperPriceForLink } from "@/lib/bookPricing";

// The one paperback line on a book page. Print editions are sold on Amazon and
// nowhere else, so this is a plain link to the book's own Amazon listing with
// the marketplace named from the URL itself — Amazon.in or Amazon.com — and a
// price only in the currency that store sells in. With no amazon_url the record
// has no listing, and then there is no element at all, not a placeholder.
export default function AmazonPaperbackLine({ book, className = "" }) {
  const amazon = String(book?.amazon_url || "").trim();
  if (!amazon) return null;

  const market = amazonMarketplace(amazon);
  const price = market ? paperPriceForLink(book, amazon) : "";
  const storeName = market ? market.label : "Amazon";

  return (
    <p className={className}>
      <a
        href={amazon}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
      >
        Also in paperback on {storeName}
        {price ? ` — ${price}` : ""} <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </p>
  );
}