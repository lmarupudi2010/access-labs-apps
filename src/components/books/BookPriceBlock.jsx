import React from "react";
import BookFormatPrices from "@/components/books/BookFormatPrices";

// The price block on a book card or book page. It reads the book's own stored
// price fields (digital, paperback, hardcover) and shows each one on its own
// line; see BookFormatPrices.
export default function BookPriceBlock({ book, compact = false, digitalHref = "", digitalLabel = "" }) {
  return (
    <BookFormatPrices
      book={book}
      variant={compact ? "card" : "detail"}
      digitalHref={digitalHref}
      digitalLabel={digitalLabel}
    />
  );
}