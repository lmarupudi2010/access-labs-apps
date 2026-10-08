import React from "react";
import { BookOpen, Headphones, Eye } from "lucide-react";
import { Image } from "@/components/ui/image";

// Start/cover screen shown before reading begins, on the same deep charcoal
// stage as the reader. Offers two mode buttons: "Read to Me" (narrated page by
// page) and "Read by Myself" (self-read, narration off until the reader asks).
export default function ReaderStartScreen({ book, pageCount, onModeSelect }) {
  return (
    <div className="reader-shell min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="max-w-md w-full">
        <div className="reader-paper reader-paper-grain overflow-hidden aspect-[4/3] flex items-center justify-center mb-8 p-3">
          {book?.coverImageUrl ? (
            <Image src={book.coverImageUrl} alt={book.title} className="w-full h-full rounded" fittingType="fit" />
          ) : (
            <BookOpen className="w-16 h-16 text-[#6B5E4A]/30" strokeWidth={1.5} />
          )}
        </div>

        <h1
          className="reader-display text-3xl md:text-4xl font-medium text-[#F7F2E9] text-center"
          style={{ letterSpacing: "-0.01em" }}
        >
          {book?.title}
        </h1>
        {book?.author && (
          <p className="reader-meta text-[#C9A24B]/80 text-center mt-3">by {book.author}</p>
        )}

        <div className="mt-10 space-y-3">
          <button
            type="button"
            onClick={() => onModeSelect("readToMe")}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full bg-[#C9A24B] text-[#141311] font-semibold text-base hover:bg-[#D4B05E] transition-colors"
          >
            <Headphones className="w-5 h-5" strokeWidth={1.5} /> Read to Me
          </button>
          <button
            type="button"
            onClick={() => onModeSelect("readByMyself")}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full border border-[#E9E4D8]/20 text-[#E9E4D8] font-semibold text-base hover:bg-white/5 transition-colors"
          >
            <Eye className="w-5 h-5" strokeWidth={1.5} /> Read by Myself
          </button>
        </div>

        <p className="reader-meta text-[#E9E4D8]/40 text-center mt-8">{pageCount || 0} pages</p>
      </div>
    </div>
  );
}