import React from "react";
import { ExternalLink } from "lucide-react";
import { amazonMarketplace, paperPriceForLink } from "@/lib/bookPricing";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

function amazonSearchUrl(book) {
  const query = [book?.title, book?.author].filter(Boolean).join(" ").trim();
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
}

// The paperback action for a book: the book's own Amazon listing when it has
// one, otherwise an Amazon search for "title author" when the caller asks for
// the fallback. The marketplace is named from the URL itself, and a price is
// printed only in the currency that store actually sells in.
export default function PaperbackButton({ book, withPrice = false, always = false, className }) {
  const storeBuild = useStoreBuild();
  const amazon = String(book?.amazon_url || "").trim();
  // A store build shows no outward retail link at all.
  if (storeBuild) return null;
  if (!amazon && !always) return null;

  const market = amazonMarketplace(amazon);
  const price = market ? paperPriceForLink(book, amazon) : "";

  return (
    <a
      href={amazon || amazonSearchUrl(book)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {market ? `Buy the paperback on ${market.label}` : "Buy the paperback"}
      {withPrice && price ? ` — ${price}` : ""}
      <ExternalLink className="w-4 h-4" />
    </a>
  );
}