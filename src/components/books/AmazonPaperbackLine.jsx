import React from "react";
import { ExternalLink } from "lucide-react";

// The one paperback line on a book page. Print editions are sold on Amazon and
// nowhere else, so this is a plain link to the book's own Amazon listing and
// nothing more: no price, no shipping or bundle promise, and — when the record
// has no amazon_url — no element at all, not a placeholder or a disabled button.
export default function AmazonPaperbackLine({ book, className = "" }) {
  const amazon = String(book?.amazon_url || "").trim();
  if (!amazon) return null;

  return (
    <p className={className}>
      <a
        href={amazon}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
      >
        Also in paperback on Amazon <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </p>
  );
}