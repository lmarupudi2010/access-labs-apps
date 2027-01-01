import React from "react";
import { BookOpen, BookMarked, Headphones } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import AuthorLink from "@/components/shared/AuthorLink";
import { modeLabel } from "@/lib/readerMode";
import BackToStories from "@/components/reader/BackToStories";
import { displayTitle } from "@/lib/displayTitle";

// The chooser every entry into a story lands on: the hero's "Start reading
// free", a library or shop card, a search result, the book page, the end of
// another story — they all open the reader, and the reader opens here. Two
// modes are always offered; a title sold as a paperback adds a third line
// pointing at that book's own Amazon listing.
export default function ReaderStartScreen({
  book,
  pageCount,
  onModeSelect,
  savedMode = null,
  hasTiming = false,
  // "story" for a picture book, "book" for a long one.
  bookNoun = "story",
  // Shown under Read for Me when this device has no voice for the book's
  // language, so the choice is never offered as if it would play.
  readToMeNotice = null,
}) {
  const paperback = String(book?.amazon_url || "").trim();

  return (
    <div className="reader-shell relative min-h-screen flex flex-col items-center justify-center px-4 pb-10 pt-16">
      {/* The cover chooser is a screen of its own, so it carries its own way out
          rather than relying on the browser's Back. */}
      <div className="absolute left-3 top-3">
        <BackToStories variant="button" />
      </div>
      <div className="max-w-md w-full animate-fade-up">
        <div className="reader-paper reader-paper-grain overflow-hidden aspect-[2/3] w-full max-w-[17rem] mx-auto flex items-center justify-center mb-8 p-3">
          {resolveImage(book) ? (
            <Image
              src={resolveImage(book)}
              alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
              className="w-full h-full rounded"
              fittingType="fit"
            />
          ) : (
            <BookOpen className="w-16 h-16 text-[#5C6B6A]/40" strokeWidth={1.5} />
          )}
        </div>

        <h1
          className="reader-display text-3xl md:text-4xl font-medium text-[#1C2B2B] text-center"
          style={{ letterSpacing: "-0.01em" }}
        >
          {displayTitle(book?.title)}
        </h1>
        {book?.author && (
          <p className="reader-meta text-[#A8842F] text-center mt-3">
            by <AuthorLink name={book.author} />
          </p>
        )}

        <div className="mt-9 space-y-3">
          <button
            type="button"
            onClick={() => onModeSelect("readToMe")}
            className="w-full text-left px-6 py-4 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
          >
            <span className="flex items-center gap-2.5 font-semibold text-base">
              <Headphones className="w-5 h-5" strokeWidth={1.5} /> Read for Me
            </span>
            <span className="mt-1 block text-sm text-primary-foreground/85">
              The {bookNoun} is read aloud{hasTiming ? ", with each word highlighted as it is spoken" : ""}.
            </span>
            {readToMeNotice && (
              <span className="mt-2 block rounded-xl bg-primary-foreground/15 px-3 py-2 text-sm font-semibold">
                {readToMeNotice}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onModeSelect("readByMyself")}
            className="w-full text-left px-6 py-4 rounded-2xl border-2 border-[#E9A23B]/70 bg-[#FDF1DC] text-[#1C2B2B] hover:bg-[#FBE7C6] transition-colors"
          >
            <span className="flex items-center gap-2.5 font-semibold text-base">
              <BookOpen className="w-5 h-5 text-[#B4700F]" strokeWidth={1.7} /> Read by Myself
            </span>
            <span className="mt-1 block text-sm text-[#5C6B6A]">
              Like a book in class: the page is set out big and clear, nothing is read aloud, and you
              turn each page yourself.
            </span>
          </button>

          {paperback && (
            <a
              href={paperback}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-2xl border border-[#A8842F]/40 text-[#8A6A22] text-sm font-semibold hover:bg-[#A8842F]/10 transition-colors"
            >
              <BookMarked className="w-4 h-4" strokeWidth={1.6} /> Buy the paperback
            </a>
          )}
        </div>

        <p className="reader-meta text-[#5C6B6A] text-center mt-8">
          {pageCount || 0} pages
          {savedMode ? ` · you last chose ${modeLabel(savedMode)}` : ""}
        </p>
      </div>
    </div>
  );
}