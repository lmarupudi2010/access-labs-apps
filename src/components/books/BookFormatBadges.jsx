import React from "react";
import { bookFormats } from "@/lib/bookPrices";

// The formats a title offers, at a glance: Digital, Paperback, Hardcover. A
// badge appears only for a format whose price the record really carries, so the
// card never promises an edition the book does not have.
export default function BookFormatBadges({ book, className = "" }) {
  const formats = bookFormats(book);
  if (formats.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {formats.map((format) => (
        <span
          key={format.key}
          className="rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground/80"
        >
          {format.label}
        </span>
      ))}
    </div>
  );
}