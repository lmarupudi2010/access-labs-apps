import React, { useState } from "react";
import BookFormats from "@/components/books/BookFormats";
import BookWhatsInside from "@/components/books/BookWhatsInside";
import BookSeriesBundle from "@/components/books/BookSeriesBundle";
import LookInsideModal from "@/components/books/LookInsideModal";

// The one product-details block every book page uses: where each format is
// bought, what is inside, the free first-pages read, and the series bundle.
export default function BookProductDetails({ book }) {
  const [preview, setPreview] = useState(false);

  return (
    <div className="mt-10 space-y-8">
      <BookFormats book={book} />
      <BookWhatsInside book={book} onPreview={() => setPreview(true)} />
      <BookSeriesBundle book={book} />
      {preview && <LookInsideModal book={book} onClose={() => setPreview(false)} />}
    </div>
  );
}