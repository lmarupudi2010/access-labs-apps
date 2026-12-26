import React, { useState } from "react";
import { BookOpen, Download, FileText, Loader2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import LookInsideModal from "@/components/books/LookInsideModal";
import useBookSamplePages from "@/hooks/useBookSamplePages";
import { openPreviewPdf } from "@/lib/previewPdf";
import { sampleHeading } from "@/lib/sampleHeading";

const cleanUrls = (list) =>
  (Array.isArray(list) ? list : [])
    .map((url) => String(url || "").trim())
    .filter(Boolean);

// The three sample pages of a printable book: three different interior pages
// spread across the book — the first page to colour, one about half way through
// and one near the end — each opening its full-size picture when clicked. A
// record whose samples were hand-picked shows its own three gallery images
// instead, and a book with fewer than three pages shows its cover first, so the
// strip is never blank.
export default function PrintableSamplePages({ book, className = "" }) {
  const { spreads, loading: serverLoading, error, pdfUrl } = useBookSamplePages(book);
  const [open, setOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);

  const gallery = cleanUrls(book?.galleryImages);
  const pages = (spreads || []).filter((spread) => String(spread?.illustrationUrl || "").trim());
  const cover = String(book?.coverImageUrl || "").trim();
  // Hand-picked samples win over the automatic choice. Gallery images also stand
  // in when the book has no interior pages of its own to show.
  const handPicked =
    gallery.length >= 3 && (book?.manualSamples === true || (!serverLoading && !pages.length));
  const chosen = handPicked
    ? gallery.slice(0, 3).map((url, index) => ({ illustrationUrl: url, label: `Sample ${index + 1}` }))
    : pages.slice(0, 3);
  // Fewer than three pages: the cover leads, then whatever pages there are.
  // The free look is the cover, then three pictures to color. Never more than four.
  const pictures = chosen.filter((page) => page.illustrationUrl !== cover).slice(0, 3);
  // Cover first, then three pictures. A hand-picked strip of three stays three
  // when the book has no separate cover image.
  const shown = [...(cover ? [{ illustrationUrl: cover, label: "Cover" }] : []), ...pictures].slice(0, 4);
  const previewUrl = String(book?.lookInsideCoverUrl || "").trim() || cover;
  const loading = !handPicked && serverLoading;

  const caption = (spread) =>
    spread.pageNumber ? `Page ${spread.pageNumber}` : spread.label || "Sample page";

  const viewPdf = async () => {
    setPdfBusy(true);
    setPdfError(false);
    try {
      await openPreviewPdf({ title: book.title, spreads: shown });
    } catch {
      setPdfError(true);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <section aria-label="Sample pages" className={`rounded-2xl border border-border bg-card p-5 soft-shadow sm:p-6 ${className}`}>
      <h2 className="font-display text-2xl font-extrabold text-foreground">
        {sampleHeading(shown)}
      </h2>

      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : shown.length ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shown.map((spread, index) => (
            <a
              key={`${spread.pageNumber ?? spread.label ?? "sample"}-${index}`}
              href={spread.illustrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${caption(spread)} full size`}
              className="group block overflow-hidden rounded-xl border border-border bg-card text-left transition-colors hover:border-primary/40"
            >
              <Image
                src={spread.illustrationUrl}
                alt={`${book.title}, ${caption(spread)}`}
                className="aspect-[3/4] w-full bg-card object-contain"
                fittingType="fit"
                loading="lazy"
              />
              <span className="block px-2 py-1.5 text-[11px] font-semibold text-muted-foreground group-hover:text-primary">
                {caption(spread)}
              </span>
            </a>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm font-semibold text-muted-foreground">
          {error ? "Sample pages could not load. The PDF has every page." : "Sample pages could not load."}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {(previewUrl || shown.length > 0) && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-accent px-6 py-3.5 font-semibold text-accent-foreground transition-colors hover:bg-accent/90 sm:w-auto"
          >
            <BookOpen className="h-5 w-5" /> Look inside
          </button>
        )}
        {shown.length > 0 && (
          <button
            type="button"
            onClick={viewPdf}
            disabled={pdfBusy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-border bg-background px-5 py-3.5 font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60 sm:w-auto"
          >
            {pdfBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileText className="h-5 w-5" />}
            {pdfBusy ? "Preparing PDF…" : "Preview as PDF"}
          </button>
        )}
        {!loading && !shown.length && pdfUrl && (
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
        <LookInsideModal book={book} spreads={shown} onClose={() => setOpen(false)} />
      )}
    </section>
  );
}