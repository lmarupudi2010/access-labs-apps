import React from "react";
import { FileText, GraduationCap } from "lucide-react";
import { ageText } from "@/lib/bookFilters";
import { hasText } from "@/lib/homeUtils";
import { sanitizeHtml } from "@/lib/sanitize";

// "What's inside" for a printable book — a Coloring Book or an Activity/Workbook.
// Only the two facts the record really holds are shown: how many pages there are
// and who they are for. A fact the record does not carry is left out, never
// filled with a placeholder.
export default function PrintableInside({ book }) {
  const pageCount = Number(book.pageCount);
  const pages = Number.isFinite(pageCount) && pageCount > 0 ? `${pageCount} pages` : "";
  const ages = ageText(book);
  if (!pages && !ages && !hasText(book.specs)) return null;

  // The stored page count includes the cover, title and copyright pages.
  // Only pages that can be colored are called coloring pages, and that count
  // is shown with the page chooser once those pages are listed.
  const pageLabel = "Pages";

  return (
    <section aria-labelledby="inside-heading" className="mt-10 rounded-2xl border border-border bg-card p-5 soft-shadow sm:p-6">
      <h2 id="inside-heading" className="font-display text-2xl font-extrabold text-foreground">
        What&rsquo;s inside
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {pages && (
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <FileText className="h-3.5 w-3.5 text-primary" /> {pageLabel}
            </p>
            <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">{pages}</p>
          </div>
        )}
        {ages && (
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <GraduationCap className="h-3.5 w-3.5 text-primary" /> Ages
            </p>
            <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">{ages}</p>
          </div>
        )}
      </div>

      {/* The record's own Full Specs, shown under the facts as it is stored. */}
      {hasText(book.specs) && (
        <div
          className="rich-body mt-5 border-t border-border pt-5 text-sm"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(book.specs) }}
        />
      )}
    </section>
  );
}