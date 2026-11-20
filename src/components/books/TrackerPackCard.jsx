import React from "react";
import { Download, FileText } from "lucide-react";

// The free printable tracker pack that comes with a title. Nothing is shown
// until the PDF is on the book's record, so the page never offers a dead link.
export default function TrackerPackCard({ book }) {
  const url = String(book?.tracker_pack_url || "").trim();
  if (!url) return null;

  return (
    <section className="flex-1 rounded-2xl border border-border bg-card p-5 soft-shadow">
      <p className="flex items-center gap-2 font-bold text-foreground">
        <FileText className="h-4 w-4 text-primary" aria-hidden="true" /> Free printable tracker pack
      </p>
      <p className="mt-1.5 text-sm text-muted-foreground">
        The trackers and workbook pages from the book, ready to print at home.
      </p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        <Download className="h-4 w-4" aria-hidden="true" /> Download the pack (PDF)
      </a>
    </section>
  );
}