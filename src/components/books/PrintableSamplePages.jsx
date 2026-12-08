import React, { useState } from "react";
import { BookOpen, Download, FileText, Loader2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import LookInsideModal from "@/components/books/LookInsideModal";
import useBookSamplePages from "@/hooks/useBookSamplePages";
import { openPreviewPdf } from "@/lib/previewPdf";

// The three sample pages of a printable book — the same block a story has. The
// pages come from the book's own page pictures, or from three pages of its PDF
// when it has no page records, so the block is never an empty box. A thumbnail
// opens the same "Look inside" panel, and Preview as PDF saves the same three.
export default function PrintableSamplePages({ book, className = "" }) {
  const { spreads, loading: serverLoading, error, pdfUrl } = useBookSamplePages(book);
  // When the book record carries three or more gallery images, those first three
  // are the sample pages, in the order they were entered. A book with fewer than
  // three keeps the three pages the server picks for it.
  const gallery = (Array.isArray(book?.galleryImages) ? book.galleryImages : [])
    .map((url) => String(url || "").trim())
    .filter(Boolean);
  const chosen = gallery.length >= 3 ? gallery.slice(0, 3) : [];
  const picked = chosen.length
    ? chosen.map((url, index) => ({
        pageNumber: index + 1,
        illustrationUrl: url,
        label: `Sample ${index + 1}`,
      }))
    : spreads || [];
  // A book whose pages cannot be picked at all still shows its Look inside
  // picture in the strip, so the block is never blank and never loses its
  // Look inside button.
  const previewUrl = String(book?.lookInsideCoverUrl || "").trim();
  const list =
    picked.length || !previewUrl
      ? picked
      : [{ pageNumber: 1, illustrationUrl: previewUrl, label: "Sample page" }];
  const loading = chosen.length ? false : serverLoading;
  const [open, setOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);

  const viewPdf = async () => {
    setPdfBusy(true);
    setPdfError(false);
    try {
      await openPreviewPdf({ title: book.title, spreads: list });
    } catch {
      setPdfError(true);
    } finally {
      setPdfBusy(false);
    }
  };

  const unavailable = !loading && !list.length;

  return (
    <section aria-label="Sample pages" className={`rounded-2xl border border-border bg-card p-5 soft-shadow sm:p-6 ${className}`}>
      <h2 className="font-display text-2xl font-extrabold text-foreground">Three sample pages</h2>

      {loading ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : list.length ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {list.map((spread, index) => {
            const shell =
              "block overflow-hidden rounded-xl border border-border bg-muted text-left transition-colors hover:border-primary/40";
            const inner = (
              <>
                <Image
                  src={spread.illustrationUrl}
                  alt={`${book.title}, ${spread.label || `page ${spread.pageNumber}`}`}
                  className="aspect-[4/3] w-full object-cover"
                  fittingType="fill"
                  loading="lazy"
                />
                <span className="block px-2 py-1.5 text-[11px] font-semibold text-muted-foreground">
                  {spread.label || `Page ${spread.pageNumber}`}
                </span>
              </>
            );
            // A hand-chosen sample opens the full-size picture in its own tab;
            // a server-picked page opens the Look inside panel, as before.
            return chosen.length ? (
              <a
                key={`${spread.pageNumber}-${index}`}
                href={spread.illustrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={shell}
                aria-label={`Open sample ${index + 1} full size`}
              >
                {inner}
              </a>
            ) : (
              <button
                key={`${spread.pageNumber}-${index}`}
                type="button"
                onClick={() => setOpen(true)}
                className={shell}
              >
                {inner}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm font-semibold text-muted-foreground">
          {error ? "Sample pages could not load. The PDF has every page." : "Sample pages could not load."}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {list.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-accent px-6 py-3.5 font-semibold text-accent-foreground transition-colors hover:bg-accent/90 sm:w-auto"
            >
              <BookOpen className="h-5 w-5" /> Look inside
            </button>
            <button
              type="button"
              onClick={viewPdf}
              disabled={pdfBusy}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-border bg-background px-5 py-3.5 font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60 sm:w-auto"
            >
              {pdfBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileText className="h-5 w-5" />}
              {pdfBusy ? "Preparing PDF…" : "Preview as PDF"}
            </button>
          </>
        )}
        {unavailable && pdfUrl && (
          <a
            href={pdfUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto"
          >
            <Download className="h-5 w-5" /> Download PDF
          </a>
        )}
      </div>
      {pdfError && (
        <p className="mt-2 text-sm font-semibold text-destructive">
          The PDF preview couldn&rsquo;t be prepared just now. Please try again.
        </p>
      )}

      {open && (
        <LookInsideModal
          book={book}
          spreads={chosen.length ? list : undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}