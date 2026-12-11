import React from "react";
import { Link } from "react-router-dom";
import { BookOpenCheck, Clock, FileText, GraduationCap, Headphones } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { ageText, hasReadAlong, readAlongPath, readingMinutes, themeLabel, themeTags } from "@/lib/bookFilters";
import AmazonBuyButtons from "@/components/books/AmazonBuyButtons";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { isActivityType, isPrintableType } from "@/lib/bookType";
import { categoryLabel } from "@/lib/categoryLabels";
import { readingLevelLabelOf } from "@/lib/bookLevelFacts";
import AuthorLink from "@/components/shared/AuthorLink";
import BookEditionSwitch from "@/components/books/BookEditionSwitch";
import SeriesPositionLabel from "@/components/books/SeriesPositionLabel";
import DrawBookQr from "@/components/books/DrawBookQr";

// The label a printable book wears: its own type, in the words the page uses.
const printableLabel = (book) => (isActivityType(book) ? "Activity workbook" : "Coloring book");

// Book page hero. A story shows its cover, title, badges, themes and the Read for
// Me button into the existing /read-along/{id} reader. A printable book —
// Coloring Book or Activity/Workbook — shows only its cover, title, ages, page
// count and the Download PDF / Print controls: no reader, no narration, no
// themes, and never the word "story".
export default function BookHeroPanel({
  book,
  editions = [],
  afterDescription = null,
  seriesOrder = [],
  seriesTotal = null,
}) {
  const printable = isPrintableType(book);
  const tags = printable ? [] : themeTags(book);
  const minutes = printable ? 0 : readingMinutes(book);
  // The book's own reading-level label ("Early Reader"); its 1–12 level is the
  // badge further down the page.
  const levelLabel = readingLevelLabelOf(book);
  const pages = Number(book.pageCount) > 0 ? `${book.pageCount} pages` : "";
  const description = printable
    ? String(book.long_description || book.description || "").trim()
    : "";
  // A coloring or activity book that has a back cover shows both, side by side.
  // Every other book keeps the single cover exactly as it was.
  const backCover = printable && hasText(book.backCoverImageUrl) ? String(book.backCoverImageUrl).trim() : "";

  return (
    <div className="grid md:grid-cols-[300px_1fr] gap-8 md:gap-12 items-start">
      <div className={backCover ? "grid grid-cols-2 gap-3 items-start" : ""}>
        <div className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[2/3]">
          <BookCover record={book} title={book.title} priority alt={`Cover of ${book.title}${book.author ? `, ${book.author}` : ""}`} />
        </div>
        {backCover && (
          <figure className="m-0">
            <div className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[2/3]">
              <Image src={backCover} alt={`Back cover of ${book.title}`} className="w-full h-full object-contain" fittingType="fit" />
            </div>
            <figcaption className="mt-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Back cover
            </figcaption>
          </figure>
        )}
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          {printable ? (
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
              {printableLabel(book)}
            </span>
          ) : (
            hasText(book.category) && (
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                {categoryLabel(book.category)}
              </span>
            )
          )}
          {/* Where this title sits in its own series, beside its type badge. */}
          <SeriesPositionLabel book={book} seriesOrder={seriesOrder} total={seriesTotal} />
        </div>
        <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground leading-tight text-balance">
          {book.title}
        </h1>
        {hasText(book.catalogNumber) && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {hasText(book.catalogCategory) && (
              <span className="px-2 py-0.5 rounded-full bg-muted font-semibold text-foreground/70">
                {book.catalogCategory}
              </span>
            )}
            <span className="font-semibold tracking-wide">{book.catalogNumber}</span>
          </p>
        )}
        {/* The credit is printed exactly as the record stores it. The author field
            can itself read "Recreated by Rao Marupudi", so no "by" and no "Author"
            label is ever added in front of it. */}
        {hasText(book.author) && (
          <p className="mt-2 text-muted-foreground">
            <AuthorLink name={book.author} />
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {hasText(ageText(book)) && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <GraduationCap className="w-4 h-4 text-primary" /> {ageText(book)}
            </span>
          )}
          {levelLabel && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground" title="Reading level">
              <BookOpenCheck className="w-4 h-4 text-primary" /> {levelLabel}
            </span>
          )}
          {printable && hasText(pages) && (
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-primary" /> {pages}
            </span>
          )}
          {minutes > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primary" /> ~{minutes} min read-aloud
            </span>
          )}
        </div>

        {/* Every title with more than one language version offers the other
            editions right under its title, so a family finds the English or
            Telugu version without hunting down the page. */}
        {!printable && editions.length > 1 && (
          <div className="mt-5">
            <BookEditionSwitch book={book} editions={editions} />
          </div>
        )}

        {printable && description && (
          <section className="mt-5">
            <h2 className="text-2xl font-extrabold text-foreground">About this book</h2>
            <p className="mt-3 whitespace-pre-line text-lg text-foreground/80 leading-relaxed">{description}</p>
          </section>
        )}

        {!printable && hasText(book.short_description) && (
          <p className="mt-5 text-lg text-foreground/80 leading-relaxed">{book.short_description}</p>
        )}

        {/* A page may add one quiet block of its own directly under the
            description, above the Read for Me controls. Only the page that passes
            it renders anything here. */}
        {afterDescription}

        {tags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {tags.map((t) => (
              <Link
                key={t}
                to={`/books?theme=${t}`}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground/80 hover:border-primary hover:text-primary transition-colors"
              >
                {themeLabel(t)}
              </Link>
            ))}
          </div>
        )}

        {printable ? (
          <div className="mt-7">
            <ColoringBookActions book={book} />
          </div>
        ) : book.coming_soon ? (
          <div className="mt-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/20 px-4 py-2.5 text-sm font-bold text-foreground">
              <Clock className="w-4 h-4" aria-hidden="true" /> Coming soon
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              This title is announced but not open yet. The online reader and the buy links appear
              here as soon as the pages are in place.
            </p>
          </div>
        ) : (
          <>
            {/* Read for Me is offered only for a title whose record carries the
                read-along edition URL; without it there is no reader to open, so
                no button is shown. */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {hasReadAlong(book) && (
                <Link
                  to={readAlongPath(book)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
                >
                  <Headphones className="w-5 h-5" /> Read for Me
                </Link>
              )}
              <AmazonBuyButtons book={book} />
            </div>
            {hasReadAlong(book) && (
              <p className="mt-3 text-sm text-muted-foreground">
                Read for Me opens the full-screen reader with narration; titles with read-along timing also highlight the words as they are read.
              </p>
            )}
          </>
        )}

        <DrawBookQr book={book} />
      </div>
    </div>
  );
}