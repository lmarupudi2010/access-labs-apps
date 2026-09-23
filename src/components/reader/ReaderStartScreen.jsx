import React from "react";
import { BookOpen, Headphones, Eye } from "lucide-react";
import { Image } from "@/components/ui/image";

// Start/cover screen shown before reading begins. Offers two mode buttons
// matching the read-along sample: "Read to Me" (narrated with Web Speech API)
// and "Read by Myself" (self-read, no narration).
export default function ReaderStartScreen({ book, pageCount, onModeSelect }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-8">
      <div className="max-w-md w-full">
        <div className="rounded-2xl overflow-hidden bg-muted soft-shadow-lg aspect-[4/3] flex items-center justify-center mb-6">
          {book?.coverImageUrl ? (
            <Image src={book.coverImageUrl} alt={book.title} className="w-full h-full" fittingType="fit" />
          ) : (
            <BookOpen className="w-16 h-16 text-muted-foreground/30" strokeWidth={1.5} />
          )}
        </div>

        <h1 className="text-2xl md:text-3xl font-extrabold text-foreground text-center">
          {book?.title}
        </h1>
        {book?.author && (
          <p className="text-muted-foreground text-center mt-1">by {book.author}</p>
        )}

        <div className="mt-8 space-y-3">
          <button
            type="button"
            onClick={() => onModeSelect("readToMe")}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-primary text-primary-foreground font-bold text-lg hover:bg-primary/90 transition-colors soft-shadow"
          >
            <Headphones className="w-6 h-6" /> Read to Me
          </button>
          <button
            type="button"
            onClick={() => onModeSelect("readByMyself")}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-muted text-foreground font-bold text-lg hover:bg-muted/70 transition-colors"
          >
            <Eye className="w-6 h-6" /> Read by Myself
          </button>
        </div>

        <p className="mt-6 text-sm text-muted-foreground text-center">
          {pageCount || 0} pages
        </p>
      </div>
    </div>
  );
}