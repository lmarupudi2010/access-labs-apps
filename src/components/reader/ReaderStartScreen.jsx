import React from "react";
import { BookOpen, Headphones, Eye } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import AuthorLink from "@/components/shared/AuthorLink";

// Start/cover screen shown before reading begins, on the same warm paper
// stage as the reader. Offers two mode buttons: "Read to Me" (narrated page by
// page) and "Read by Myself" (self-read, narration off until the reader asks).
// The cover and title fade in gently so the illustration can breathe.
export default function ReaderStartScreen({ book, pageCount, onModeSelect }) {
  return (
    <div className="reader-shell min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="max-w-md w-full animate-fade-up">
        <div className="reader-paper reader-paper-grain overflow-hidden aspect-[4/3] flex items-center justify-center mb-8 p-3">
          {resolveImage(book) ? (
            <Image src={resolveImage(book)} alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`} className="w-full h-full rounded" fittingType="fit" />
          ) : (
            <BookOpen className="w-16 h-16 text-[#5C6B6A]/40" strokeWidth={1.5} />
          )}
        </div>

        <h1
          className="reader-display text-3xl md:text-4xl font-medium text-[#1C2B2B] text-center"
          style={{ letterSpacing: "-0.01em" }}
        >
          {book?.title}
        </h1>
        {book?.author && (
          <p className="reader-meta text-[#A8842F] text-center mt-3">
            by <AuthorLink name={book.author} />
          </p>
        )}

        <div className="mt-10 space-y-3">
          <button
            type="button"
            onClick={() => onModeSelect("readToMe")}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full bg-primary text-primary-foreground font-semibold text-base hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Headphones className="w-5 h-5" strokeWidth={1.5} /> Read to Me
          </button>
          <button
            type="button"
            onClick={() => onModeSelect("readByMyself")}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full border border-[#1C2B2B]/20 text-[#1C2B2B] font-semibold text-base hover:bg-[#1C2B2B]/5 transition-colors"
          >
            <Eye className="w-5 h-5" strokeWidth={1.5} /> Read by Myself
          </button>
        </div>

        <p className="reader-meta text-[#5C6B6A] text-center mt-8">{pageCount || 0} pages</p>
      </div>
    </div>
  );
}