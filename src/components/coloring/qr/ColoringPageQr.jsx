import React from "react";
import { QrCode } from "lucide-react";
import { coloringQrImageUrl, coloringShortUrl } from "@/lib/coloringQr";
import QrTapButton from "@/components/coloring/qr/QrTapButton";

// The scan door for one coloring page, shown beside Color online.
// A catalogue book with Book.coloring_qr_url opens through /c/{slug}/{page};
// otherwise it opens through /color/{slug}/{page}. Either address stays on
// Access Labs and keeps the requested page. A coloring pack passes its own
// url, because those pictures are not catalogue books.
export default function ColoringPageQr({ book, pageNumber, url: pageUrl, label }) {
  const url = pageUrl || (book ? coloringShortUrl(book, pageNumber) : "");
  if (!url || !pageNumber) return null;
  if (!pageUrl && !book?.id) return null;
  const src = coloringQrImageUrl(url, 280);
  const heading = label || `Scan to color page ${pageNumber}`;
  const alt = label ? `QR code for ${label}` : `QR code that opens page ${pageNumber} of ${book.title} for coloring`;

  return (
    <section className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4">
      <QrTapButton src={src} alt={alt} href={url} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-bold text-foreground">
          <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
          {heading}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Tap or scan to color. Scan to color on a phone or iPad.
        </p>
      </div>
    </section>
  );
}