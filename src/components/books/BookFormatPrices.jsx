import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  amazonLinkFor,
  bookFormats,
  bundleSaving,
  formatUsd,
  isBundle,
  isFreeBook,
  loadBundleMembers,
} from "@/lib/bookPrices";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";
import { Image } from "@/components/ui/image";

// The bundle's saving against buying its member books one by one, loaded once
// the card is on screen.
function useBundleSaving(book) {
  const [saving, setSaving] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setSaving(null);
    if (!isBundle(book)) return () => { cancelled = true; };
    loadBundleMembers(book).then((members) => {
      if (!cancelled) setSaving(bundleSaving(book, members));
    });
    return () => { cancelled = true; };
  }, [book]);
  return saving;
}

// Every price a book shows, one format per line: Digital $6.99, Paperback
// $14.99, Hardcover $22.99. A format with no stored price is left out; a book
// with none says so. `variant` is "card" for grids and "detail" for book pages.
export default function BookFormatPrices({ book, variant = "card", className = "", showAmazon = true, digitalLabel = "" }) {
  const storeBuild = useStoreBuild();
  const saving = useBundleSaving(book);

  if (isFreeBook(book)) return <span className="font-bold text-primary">Free</span>;
  if (storeBuild) return <StoreBuildPriceNote />;

  const formats = bookFormats(book);
  if (formats.length === 0) {
    return <span className="text-sm font-semibold text-muted-foreground">Price coming soon</span>;
  }

  const amazonUrl = showAmazon ? amazonLinkFor(book) : "";
  const detail = variant === "detail";

  return (
    <div className={`${detail ? "flex flex-col gap-1.5" : "flex flex-col gap-0.5 leading-tight"} ${className}`}>
      {formats.map((format) => {
        // On the book page the Hardcover line carries the hardcover front, so
        // the buyer sees which edition the price belongs to.
        const hardcoverArt = detail && format.key === "hardcover" ? book.hardcover_cover_url : "";
        // A card may word the digital line its own way ("Digital Read-Along Only").
        const label = format.key === "digital" && digitalLabel ? digitalLabel : format.label;
        return (
          <div key={format.key} className="flex items-center gap-2">
            {hardcoverArt && (
              <Image
                src={hardcoverArt}
                alt={`Hardcover of ${book.title}`}
                className="h-14 w-11 shrink-0 rounded border border-border bg-muted"
              />
            )}
            <div className="flex items-baseline gap-2">
              <span
                className={
                  detail
                    ? "w-24 shrink-0 text-sm font-semibold text-muted-foreground"
                    : "text-xs font-semibold text-muted-foreground"
                }
              >
                {label}
              </span>
              <span
                className={
                  detail
                    ? "text-2xl font-extrabold text-foreground"
                    : "text-sm font-bold text-foreground"
                }
              >
                {formatUsd(format.amount)}
              </span>
            </div>
          </div>
        );
      })}

      {amazonUrl && (
        <a
          href={amazonUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Also on Amazon <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}

      {saving && (
        <p className="text-xs font-bold text-primary">
          You save {formatUsd(saving.saving)} on {saving.label}
        </p>
      )}
    </div>
  );
}