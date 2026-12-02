import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath, storyNumber, volumeNumber } from "@/lib/bookFilters";
import { isPrintableType } from "@/lib/bookType";

// Where a book sits in its series, said in the series' own numbering: volume
// first, then the story's number inside that volume. Never an array position.
function placeLabel(book, books, volumeCounts) {
  const volume = volumeNumber(book);
  const story = storyNumber(book);
  if (volume === null) return story !== null ? `Story ${story}` : "";
  const inVolume = volumeCounts.get(volume) || 0;
  const storyPart = story !== null ? `, Story ${story}${inVolume ? ` of ${inVolume}` : ""}` : "";
  return `Volume ${volume}${storyPart}`;
}

// "More in this series" on a book page. It knows the whole series in reading
// order — volume, then story — so the next book it offers is the next story in
// that volume, and every tile carries the number the series gives it.
export default function MoreInSeries({ books, currentBookId, seriesName, seriesPath, storyCount, hasMore, loading, onLoadMore }) {
  const order = Array.isArray(books) ? books : [];
  if (order.length < 2) return null;

  const position = order.findIndex((b) => b.id === currentBookId);
  const current = position >= 0 ? order[position] : null;
  const printable = isPrintableType(current);
  const total = Number.isFinite(storyCount) ? storyCount : order.length;
  const others = order.filter((b) => b.id !== currentBookId);
  if (others.length === 0) return null;

  // The series' own story total when it holds more than is published yet, so
  // this link quotes the same number the series page does. A series without
  // numbered stories (the activity workbooks) is counted in books.
  const numbered = !printable && storyNumber(current) !== null;
  const allLabel =
    numbered && total > order.length
      ? `${total} stories`
      : `${total} ${total === 1 ? "book" : "books"}`;

  const volumeCounts = new Map();
  for (const book of order) {
    const volume = volumeNumber(book);
    if (volume !== null) volumeCounts.set(volume, (volumeCounts.get(volume) || 0) + 1);
  }

  // Printable series list every member, including the open book and bundles,
  // without story numbers or a reading prompt. Story series keep their next book.
  const next = !printable && position >= 0 ? order[position + 1] : null;
  const rest = printable ? order : others.filter((b) => !next || b.id !== next.id);
  const here = !printable && current ? placeLabel(current, order, volumeCounts) : "";
  const nextStory = next && !isPrintableType(next) ? storyNumber(next) : null;

  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">More in this series</h2>
          <p className="mt-2 text-sm font-semibold text-muted-foreground">
            {hasText(seriesName) ? `${seriesName} · ` : ""}
            {hasText(here) ? here : `${total} books`}
          </p>
        </div>
        {hasText(seriesPath) && (
          <Link
            to={seriesPath}
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
          >
            All {allLabel} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        )}
      </div>

      {next && (
        <Link
          to={bookPath(next)}
          className="group flex items-center gap-5 rounded-2xl bg-secondary/50 border border-border p-4 sm:p-5 soft-shadow hover:-translate-y-0.5 transition-transform duration-300"
        >
          <div className="w-20 sm:w-24 shrink-0 aspect-[2/3] rounded-xl overflow-hidden bg-muted border border-border">
            <BookCover
              record={next}
              title={next.title}
              alt={`Cover of ${next.title}`}
              imgClassName="group-hover:scale-[1.04]"
            />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
              <BookOpen className="w-3.5 h-3.5" /> Read next
              {nextStory !== null ? ` · Story ${nextStory}` : ""}
            </span>
            <h3 className="mt-2 font-display text-lg font-extrabold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
              {next.title}
            </h3>
            {hasText(ageText(next)) && (
              <p className="mt-1 text-xs text-muted-foreground">{ageText(next)}</p>
            )}
          </div>
          <ArrowRight className="hidden sm:block w-5 h-5 shrink-0 text-primary group-hover:translate-x-1 transition-transform" />
        </Link>
      )}

      {rest.length > 0 && (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-5">
          {rest.map((book) => {
            const story = isPrintableType(book) ? null : storyNumber(book);
            return (
              <Link key={book.id} to={bookPath(book)} aria-current={book.id === currentBookId ? "page" : undefined} className="group relative">
                <div className="aspect-[2/3] rounded-xl overflow-hidden bg-muted border border-border">
                  <BookCover
                    record={book}
                    title={book.title}
                    alt={`Cover of ${book.title}`}
                    zoom
                    imgClassName="group-hover:scale-[1.04]"
                  />
                </div>
                {story !== null && story > 0 && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-card/90 border border-border text-[11px] font-bold text-foreground">
                    {story}
                  </span>
                )}
                <h3 className="mt-3 text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors line-clamp-2">
                  {book.title}
                </h3>
              </Link>
            );
          })}
        </div>
      )}
      {hasMore && (
        <button type="button" onClick={onLoadMore} disabled={loading}
          className="mt-6 min-h-[44px] rounded-xl border border-border bg-card px-5 py-2.5 font-semibold text-primary hover:bg-muted disabled:opacity-60">
          {loading ? "Loading…" : "Load more books"}
        </button>
      )}
    </section>
  );
}