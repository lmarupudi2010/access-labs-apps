import React from "react";
import { ExternalLink } from "lucide-react";
import { formatPaperPrice } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";

// The paperback link for a book that has an amazon_url, opening Amazon in a new
// tab. Renders nothing at all when the book has no Amazon link.
export default function PaperbackButton({ book, withPrice = false, className }) {
  const currency = useVisitorCurrency();
  const amazon = String(book?.amazon_url || "").trim();
  if (!amazon) return null;

  return (
    <a href={amazon} target="_blank" rel="noopener noreferrer" className={className}>
      Buy paperback on Amazon{withPrice ? ` · ${formatPaperPrice(book, currency)}` : ""}
      <ExternalLink className="w-4 h-4" />
    </a>
  );
}