import React from "react";
import { QrCode } from "lucide-react";
import { coloringQrImageUrl, coloringShortUrl } from "@/lib/coloringQr";

// The scan door for one coloring page, shown beside Color online.
// A catalogue book opens through /color/{slug}/{page}. A coloring pack passes
// its own url, because those pictures are not catalogue books.
export default function ColoringPageQr({ book, pageNumber, url: pageUrl, label }) {
  const url = pageUrl || (book ? coloringShortUrl(book, pageNumber) : "");
  if (!url || !pageNumber) return null;
  if (!pageUrl && !book?.id) return null;
  const src = coloringQrImageUrl(url, 280);
  const heading = label || `Scan to color page ${pageNumber}`;

  return (
    <section className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4">
      <img
        src={src}
        alt={label ? `QR code for ${label}` : `QR code that opens page ${pageNumber} of ${book.title} for coloring`}
        width="120"
        height="120"
        className="h-[120px] w-[120px] rounded-xl border border-border bg-white p-1.5"
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-bold text-foreground">
          <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
          {heading}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          The same code is printed on this page. A phone or tablet opens the coloring canvas for this page.
        </p>
        <p className="mt-2 break-all text-xs text-muted-foreground">{url}</p>
      </div>
    </section>
  );
}
