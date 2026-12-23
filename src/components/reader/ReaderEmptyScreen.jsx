import React, { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";

// Shown by the reader when a book has no book pages yet — its read-along content
// is still being prepared. The book's own cover, title and blurb keep the page
// recognisable, and no empty page flipper is mounted behind it.
export default function ReaderEmptyScreen({ book, onExit }) {
  const [blurb, setBlurb] = useState("");

  // The reader only carries a thin book summary, so the blurb is read from the
  // record itself — and only while this state is on screen.
  useEffect(() => {
    if (!book?.id) return;
    let cancelled = false;
    base44.entities.Book.get(book.id)
      .then((full) => {
        if (cancelled || !full) return;
        setBlurb(full.short_description || full.description || full.long_description || "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book?.id]);

  const title = book?.title || "This story";

  return (
    <div className="reader-shell min-h-screen flex items-center justify-center px-4 py-16">
      <div className="reader-paper reader-paper-grain rounded-3xl w-full max-w-lg p-6 md:p-8 text-center">
        {resolveImage(book) && (
          <Image
            src={resolveImage(book)}
            alt={title}
            className="mx-auto w-36 md:w-40 aspect-[2/3] rounded-xl overflow-hidden soft-shadow"
            fittingType="fit"
          />
        )}
        <h1 className="mt-5 text-2xl font-extrabold text-foreground">{title}</h1>
        {blurb && <p className="mt-2 text-muted-foreground">{blurb}</p>}
        {/* A published title on sale is never told it is "coming soon": this
            screen only appears when the story's reader could not be opened. */}
        <p className="mt-4 font-semibold text-foreground">
          This story&rsquo;s read-along isn&rsquo;t ready to open here yet.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to stories
        </button>
      </div>
    </div>
  );
}