import React, { useEffect, useState } from "react";
import { BookOpen, GraduationCap, Clock, Sparkles, FileText, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { openPreviewPdf } from "@/lib/previewPdf";
import { ageText, readingMinutes, themeLabel, themeTags } from "@/lib/bookFilters";
import { isTotaBook } from "@/lib/totaEditions";
import ToConfirm from "@/components/books/ToConfirm";

function Fact({ icon: Icon, label, value, missing }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3.5">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" /> {label}
      </p>
      <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">
        {value || <span className="text-muted-foreground">—</span>}
      </p>
      {!value && missing}
    </div>
  );
}

// "What's inside": the facts we hold about the book, three real interior pages
// from the server preview (art and page numbers, never the story text), and the
// free first-pages read.
export default function BookWhatsInside({ book, onPreview }) {
  const [spreads, setSpreads] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);

  // The same three pages the thumbnails show, opened as a PDF a visitor can
  // read or keep before deciding to buy.
  const viewPdf = async () => {
    setPdfBusy(true);
    setPdfError(false);
    try {
      await openPreviewPdf({ title: book.title, spreads });
    } catch {
      setPdfError(true);
    } finally {
      setPdfBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setSpreads(null);
    base44.functions
      .invoke("getBookPreview", { bookId: book.id })
      .then((res) => {
        if (cancelled) return;
        setSpreads((res?.data?.spreads || []).slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setSpreads([]);
      });
    return () => {
      cancelled = true;
    };
  }, [book.id]);

  const pages = Number(book.pageCount) > 0 ? `${book.pageCount} pages` : "";
  const ages = ageText(book);
  const minutes = readingMinutes(book);
  // An Ask Tota book shows its themes in the Values taught tile; every other
  // title keeps lesson_learned, which the What We Learn tab also uses.
  const themes =
    String(book.themes || "").trim() ||
    themeTags(book).map(themeLabel).join(" · ");
  const values = isTotaBook(book)
    ? themes
    : String(book.lesson_learned || "").trim() || themes;

  return (
    <section aria-labelledby="inside-heading" className="rounded-2xl border border-border bg-card p-5 soft-shadow sm:p-6">
      <h2 id="inside-heading" className="font-display text-2xl font-extrabold text-foreground">
        What&rsquo;s inside
      </h2>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Fact
          icon={FileText}
          label="Page count"
          value={pages}
          missing={<ToConfirm>add this book&rsquo;s page count</ToConfirm>}
        />
        <Fact
          icon={GraduationCap}
          label="Age range"
          value={ages}
          missing={<ToConfirm>add the recommended age range</ToConfirm>}
        />
        {/* A read-aloud time the record does not hold is left out rather than
            printed as a dash. */}
        {minutes > 0 && (
          <Fact icon={Clock} label="Read-aloud time" value={`~${minutes} min`} />
        )}
        <Fact
          icon={Sparkles}
          label="Values taught"
          value={values}
          missing={<ToConfirm>add what this story teaches</ToConfirm>}
        />
      </div>

      <div className="mt-5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          Three sample pages
        </p>
        {spreads === null ? (
          <div className="mt-2 grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : spreads.length > 0 ? (
          <div className="mt-2 grid grid-cols-3 gap-3">
            {spreads.map((spread) => (
              <button
                key={spread.pageNumber}
                type="button"
                onClick={onPreview}
                className="overflow-hidden rounded-xl border border-border bg-muted text-left transition-colors hover:border-primary/40"
              >
                <Image
                  src={spread.illustrationUrl}
                  alt={`${book.title}, page ${spread.pageNumber}`}
                  className="aspect-[4/3] w-full object-cover"
                  fittingType="fill"
                  loading="lazy"
                />
                <span className="block px-2 py-1.5 text-[11px] font-semibold text-muted-foreground">
                  Page {spread.pageNumber}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Sample pages are being prepared for this title.
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-accent px-6 py-3.5 font-semibold text-accent-foreground transition-colors hover:bg-accent/90 sm:w-auto"
        >
          <BookOpen className="h-5 w-5" /> Read the first pages free
        </button>
        {spreads && spreads.length > 0 && (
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