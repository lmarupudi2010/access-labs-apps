import React from "react";
import { Link } from "react-router-dom";
import { Pencil, QrCode } from "lucide-react";
import { drawQrImageUrl } from "@/lib/drawEveryAnimal";
import { drawViewPath, guideDrawPath, isDrawEveryAnimalBook } from "@/lib/drawMatch";

// A code built from this book's draw address, shown on the book card and the
// book page. Scanning it opens the draw-on-screen view on a phone or tablet.
export default function DrawBookQr({ book, printable, compact = false }) {
  const path = printable ? guideDrawPath(printable) : isDrawEveryAnimalBook(book) ? drawViewPath(book) : "";
  if (!path) return null;
  const src = drawQrImageUrl(path, compact ? 220 : 280);
  const name = printable?.title || book?.title || "this book";
  const size = compact ? 96 : 140;

  return (
    <div className={compact ? "mt-3 flex items-center gap-3" : "mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4"}>
      <img
        src={src}
        alt={`QR code that opens the draw-on-screen view for ${name}`}
        width={size}
        height={size}
        className="rounded-xl border border-border bg-white p-1"
        style={{ width: size, height: size }}
      />
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-bold text-foreground">
          <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
          Scan to draw
        </p>
        {!compact && (
          <p className="mt-1 text-sm text-muted-foreground">
            The code opens this book's drawing pages on a phone or tablet.
          </p>
        )}
        <Link
          to={path}
          className={`inline-flex items-center gap-1.5 font-semibold text-primary hover:underline ${compact ? "mt-1 text-xs" : "mt-2 text-sm"}`}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Draw on screen
        </Link>
      </div>
    </div>
  );
}
