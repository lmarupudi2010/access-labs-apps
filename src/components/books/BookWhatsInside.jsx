import React, { useState } from "react";
import { BookOpen, GraduationCap, Clock, Sparkles, FileText, Loader2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import { openPreviewPdf } from "@/lib/previewPdf";
import useBookSamplePages from "@/hooks/useBookSamplePages";
import { ageText, readingMinutes } from "@/lib/bookFilters";
import { hasText } from "@/lib/homeUtils";
import { sanitizeHtml } from "@/lib/sanitize";

// The first three theme values the record really holds: its own tags, else the
// free-text themes split on commas. Empty when the record carries neither.
function firstThemes(book) {
  // A short hand-written values line wins over the long search keywords.
  const own = String(book?.values_taught || "")
    .split("·")
    .map((part) => part.trim())
    .filter(Boolean);
  if (own.length) return own.slice(0, 3);
  const tags = Array.isArray(book?.theme_tags)
    ? book.theme_tags.map((tag) => String(tag).trim()).filter(Boolean)
    : [];
  const list = tags.length
    ? tags
    : String(book?.themes || "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
  return list.slice(0, 3);
}

// One fact the record really holds. A fact the record does not carry is never
// rendered, so the block never shows a placeholder.
function Fact({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3.5">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" /> {label}
      </p>
      <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">{value}</p>
    </div>
  );
}

// "What's inside": the facts we hold about the book, three real interior pages
// from the server preview (art and page numbers, never the story text), and the
// free first-pages read.
export default function BookWhatsInside({ book, onPreview }) {
  // The three sample pages, from the server's own rules — a collection labels
  // each page with its story, and a printable whose pages live in its PDF shows
  // three of the PDF's own pages.
  const { spreads, loading } = useBookSamplePages(book);
  const list = spreads || [];
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);

  // The same three pages the thumbnails show, opened as a PDF a visitor can
  // read or keep before deciding to buy.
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

  const pages = Number(book.pageCount) > 0 ? `${book.pageCount} pages` : "";
  const ages = ageText(book);
  // Read-aloud time through the one shared helper: the record's own figure,
  // else its word count at 150 words a minute. Zero when it has neither, and
  // the chip is then left out entirely.
  const minutes = readingMinutes(book);
  // The first three theme values the record really holds.
  const values = firstThemes(book).join(" · ");

  return (
    <section aria-labelledby="inside-heading" className="rounded-2xl border border-border bg-card p-5 soft-shadow sm:p-6">
      <h2 id="inside-heading" className="font-display text-2xl font-extrabold text-foreground">
        What&rsquo;s inside
      </h2>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Each fact appears only when the record holds it, so nothing is ever
            printed as a dash or as a note about missing data. */}
        {pages && <Fact icon={FileText} label="Page count" value={pages} />}
        {ages && <Fact icon={GraduationCap} label="Age range" value={ages} />}
        {minutes > 0 && (
          <Fact icon={Clock} label="Read-aloud time" value={`~${minutes} min`} />
        )}
        {values && <Fact icon={Sparkles} label="Values taught" value={values} />}
      </div>

      {/* The record's own Full Specs (publisher, prices, version note), shown
          under the facts exactly as it is stored, when it has any. */}
      {hasText(book.specs) && (
        <div
          className="rich-body mt-5 border-t border-border pt-5 text-sm"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(book.specs) }}
        />
      )}

      {/* The three sample pages, shown only once the server has really returned
          them — never a line explaining that they are missing. */}
      {loading ? (
        <div className="mt-5 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : list.length > 0 ? (
        <div className="mt-5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Three sample pages
          </p>
          <div className="mt-2 grid grid-cols-3 gap-3">
            {list.map((spread, index) => (
              <button
                key={`${spread.label || "page"}-${spread.pageNumber}-${index}`}
                type="button"
                onClick={onPreview}
                className="overflow-hidden rounded-xl border border-border bg-muted text-left transition-colors hover:border-primary/40"
              >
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
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-accent px-6 py-3.5 font-semibold text-accent-foreground transition-colors hover:bg-accent/90 sm:w-auto"
        >
          <BookOpen className="h-5 w-5" /> Read the first pages free
        </button>
        {list.length > 0 && (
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
      </div>
      {pdfError && (
        <p className="mt-2 text-sm font-semibold text-destructive">
          The PDF preview couldn&rsquo;t be prepared just now. Please try again.
        </p>
      )}
    </section>
  );
}