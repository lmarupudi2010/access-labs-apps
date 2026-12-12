import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Palette, PencilLine, FileDown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { downloadableIds } from "@/lib/protectedDownloads";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import { isActivityType, isPrintableType } from "@/lib/bookType";
import { columnForPrintable } from "@/lib/freePrintableColumns";

// Everything that goes with this book, in one panel under the read button:
// the Parents and Teachers Guide, the coloring pages, the activity sheets and —
// for a printable book — the book's own PDF. Each row only exists when the
// record really holds it, and a book with none of them shows no panel at all.
const isColoringSheet = (sheet) =>
  sheet.category === "Coloring Pages" || sheet.skill === "colouring";

export default function PrintAndPlayPanel({ book, className = "mt-6" }) {
  const [guides, setGuides] = useState([]);
  const [sheets, setSheets] = useState([]);
  const { source: pdfSource } = useColoringBookPdf(book, { withFile: false });
  const printableBook = isPrintableType(book);
  const bookId = book?.id;

  useEffect(() => {
    if (!bookId) return undefined;
    let cancelled = false;
    Promise.all([
      base44.entities.Guide.filter({ status: "published" }, "-created_date", 200).catch(() => []),
      base44.entities.Printable
        .filter(
          { related_book: bookId, isPublished: true },
          "sortOrder",
          50
        )
        .catch(() => []),
      downloadableIds("printable"),
    ]).then(([guideRows, sheetRows, withFile]) => {
      if (cancelled) return;
      const guideList = guideRows?.items || guideRows || [];
      const sheetList = (sheetRows?.items || sheetRows || []).filter((sheet) => withFile.has(String(sheet.id)));
      setGuides(guideList.filter((guide) => (guide.related_books || []).includes(bookId)));
      // A printable book's own PDF is listed once, as the book PDF below.
      setSheets(printableBook ? [] : sheetList.filter((sheet) => columnForPrintable(sheet)));
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, printableBook]);

  const coloringSheets = sheets.filter(isColoringSheet);
  const activitySheets = sheets.filter((sheet) => !isColoringSheet(sheet));
  const rows = [];

  guides.forEach((guide) => {
    rows.push({
      key: `guide-${guide.id}`,
      icon: BookOpen,
      label: guide.title,
      hint: "Parents and Teachers Guide",
      to: `/guides/${guide.slug || guide.id}`,
    });
  });
  coloringSheets.forEach((sheet) => {
    rows.push({
      key: `coloring-${sheet.id}`,
      icon: Palette,
      label: sheet.title,
      hint: "Coloring pages",
      to: `/printables/${sheet.slug || sheet.id}`,
    });
  });
  activitySheets.forEach((sheet) => {
    rows.push({
      key: `activity-${sheet.id}`,
      icon: PencilLine,
      label: sheet.title,
      hint: "Activity sheet",
      to: `/printables/${sheet.slug || sheet.id}`,
    });
  });
  if (printableBook && pdfSource) {
    rows.push({
      key: "book-pdf",
      icon: FileDown,
      label: `${book.title} PDF`,
      hint: isActivityType(book) ? "The whole activity book" : "The whole coloring book",
      source: pdfSource,
      download: true,
    });
  }

  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="print-and-play-heading"
      className={`rounded-2xl border border-border bg-card p-5 soft-shadow ${className}`}
    >
      <h2 id="print-and-play-heading" className="font-display text-lg font-extrabold text-foreground">
        Print and play
      </h2>
      <ul className="mt-3 divide-y divide-border">
        {rows.map((row) => {
          const Icon = row.icon;
          const inner = (
            <>
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{row.label}</span>
                <span className="block text-xs text-muted-foreground">{row.hint}</span>
              </span>
              <span className="shrink-0 text-xs font-bold uppercase tracking-wide text-primary">
                {row.download ? "Download" : "Open"}
              </span>
            </>
          );
          return (
            <li key={row.key}>
              {row.download ? (
                <div className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{row.label}</span>
                    <span className="block text-xs text-muted-foreground">{row.hint}</span>
                  </span>
                  <ProtectedDownloadButton
                    kind={row.source.kind}
                    id={row.source.id}
                    title={row.label}
                    icon={null}
                    className="shrink-0 text-xs font-bold uppercase tracking-wide text-primary disabled:opacity-60"
                  />
                </div>
              ) : (
                <Link to={row.to} className="flex items-center gap-3 py-2.5">
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}