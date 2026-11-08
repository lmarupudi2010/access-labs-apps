import React from "react";
import { ExternalLink } from "lucide-react";
import { formatPaperPrice } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

function amazonSearchUrl(book) {
  const query = [book?.title, book?.author].filter(Boolean).join(" ").trim();
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
}

// The paperback action for a book: the book's own Amazon listing when it has
// one, otherwise an Amazon search for "title author" when the caller asks for
// the fallback. The price is the book's paperback price in the visitor's
// currency (the standard $9.99 when the record has none).
export default function PaperbackButton({ book, withPrice = false, always = false, className }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const amazon = String(book?.amazon_url || "").trim();
  // A store build shows no outward retail link at all.
  if (storeBuild) return null;
  if (!amazon && !always) return null;

  return (
    <a
      href={amazon || amazonSearchUrl(book)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      Buy the paperback{withPrice ? ` — ${formatPaperPrice(book, currency)}` : ""}
      <ExternalLink className="w-4 h-4" />
    </a>
  );
}