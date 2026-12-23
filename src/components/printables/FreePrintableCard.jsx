import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, FileText } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import DownloadCount from "@/components/printables/DownloadCount";
import { categoryLabel } from "@/lib/categoryLabels";
import { hasText } from "@/lib/homeUtils";
import { printableKind } from "@/lib/printableShelf";
import { isPrintableType } from "@/lib/bookType";
import { isFreePrintableItem } from "@/lib/printTabs";
import OpenFirstPageButton from "@/components/printables/OpenFirstPageButton";
import DrawBookQr from "@/components/books/DrawBookQr";

// One tile of the Free Printables gallery: the sheet itself mounted on warm
// paper, like a print laid on a page. The card opens the printable's own page,
// where the full-size sheet and its download sit, and carries a link to the book
// the sheet belongs to. No label, badge, or link is pinned over the cover.
// Book titles sit at the top of the art, so the kind block — Parent Guide and
// every other type — goes downward, under the heading, clear of the words and
// clear of the picture. The cover is fit whole, including square, 6x9, and
// 8.5x11 art, so a frame crop cannot cut the title either.
export default function FreePrintableCard({ item, coverUrl, book }) {
  const to = `/printables/${item.slug || item.id}`;
  const worksheets = printableKind(item) === "worksheets";
  // A story or novel stays on the book shelves. The card opens the sheet only.
  const bookLink = book?.slug && isPrintableType(book) ? book : null;
  const category = hasText(item.category) ? categoryLabel(item.category) : "";

  return (
    <div className="printable-card group">
      <Link to={to} className="flex flex-1 flex-col" aria-label={`View ${item.title}`}>
        <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-background">
          <RecordImage
            record={item}
            src={coverUrl}
            title={item.title}
            icon={FileText}
            fit="contain"
            className="transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col px-1.5 pb-1.5 pt-3">
          <h3 className="break-words font-serif text-lg font-semibold leading-snug text-foreground">
            {item.title}
          </h3>
          {(category || worksheets) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {category && (
                <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-primary">
                  {category}
                </span>
              )}
              {worksheets && (
                <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-accent-foreground">
                  Free sample
                </span>
              )}
            </div>
          )}
          <DownloadCount count={item.download_count} className="pt-1.5" />
          <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary">
            View &amp; print
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>

      {/* A free sample opens and prints its first page with no account. */}
      {isFreePrintableItem(item) && <OpenFirstPageButton item={item} />}

      <DrawBookQr printable={item} compact />

      {bookLink && (
        <Link
          to={`/books/${bookLink.slug}`}
          className="relative mt-1 inline-flex items-center gap-1.5 px-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          <BookOpen className="h-3.5 w-3.5" /> Read the book
        </Link>
      )}
    </div>
  );
}