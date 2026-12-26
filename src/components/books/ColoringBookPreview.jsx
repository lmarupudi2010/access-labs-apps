import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Palette } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { applySeo } from "@/lib/seo";
import { categoryLabel } from "@/lib/categoryLabels";
import { displayTitle } from "@/lib/displayTitle";

// A silent look inside a coloring book: the illustrated spreads turn page by
// page (illustration left, caption right) with no narration, no audio controls
// and no word highlighting — there is nothing to read aloud.
export default function ColoringBookPreview({ book }) {
  const [spreads, setSpreads] = useState(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    applySeo({
      title: `${displayTitle(book.title)} — a printable coloring book`,
      description: `Look inside ${displayTitle(book.title)}, then download or print the pages to color.`,
      path: `/books/${book.slug || book.id}`,
    });
  }, [book.id, book.slug, book.title]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("getBookSpreads", { bookId: book.id });
        if (!cancelled) setSpreads(res?.data?.spreads || []);
      } catch {
        if (!cancelled) setSpreads([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book.id]);

  const total = spreads?.length || 0;
  const current = total > 0 ? spreads[Math.min(index, total - 1)] : null;
  const go = (delta) => setIndex((i) => Math.min(Math.max(i + delta, 0), Math.max(total - 1, 0)));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total]);

  const caption = (current?.pageText || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

  return (
    <div className="container-pad mx-auto max-w-pad py-10">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
        <Link to="/books" className="hover:text-primary">
          Library
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium truncate max-w-[240px]">{displayTitle(book.title)}</span>
      </nav>

      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
          <Palette className="w-3.5 h-3.5" /> {categoryLabel("Coloring Book")}
        </span>
        <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground text-balance">
          {displayTitle(book.title)}
        </h1>
        <p className="mt-3 text-muted-foreground">
          Look inside, then download or print the pages to color. No read-along for this book.
        </p>
        <div className="mt-5">
          <ColoringBookActions book={book} />
        </div>
      </div>

      <section className="mt-8 rounded-3xl bg-card border border-border soft-shadow p-4 md:p-6">
        {spreads === null ? (
          <div className="h-72 md:h-96 rounded-2xl bg-muted/60 animate-pulse" />
        ) : total === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            The preview pages for this book aren’t ready yet — the PDF above has every page.
          </p>
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-4 md:gap-6 items-stretch">
              <div className="rounded-2xl overflow-hidden bg-muted aspect-[4/5] md:aspect-auto md:min-h-[380px]">
                <Image
                  src={current?.illustrationUrl}
                  alt={`Page ${current?.pageNumber || index + 1} of ${book.title}`}
                  className="w-full h-full object-contain"
                  fittingType="fit"
                />
              </div>
              <div className="flex flex-col justify-center rounded-2xl bg-background border border-border p-6 md:p-8">
                <p className="text-sm font-bold text-primary">
                  Page {current?.pageNumber || index + 1} of {total}
                </p>
                {caption ? (
                  <p className="mt-3 text-xl md:text-2xl font-semibold text-foreground">{caption}</p>
                ) : (
                  <p className="mt-3 text-muted-foreground">A page to color.</p>
                )}
                <p className="mt-4 text-sm text-muted-foreground">
                  Print the page, then bring it to life with your own colors.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => go(-1)}
                disabled={index === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <span className="text-sm text-muted-foreground">
                {Math.min(index + 1, total)} / {total}
              </span>
              <button
                type="button"
                onClick={() => go(1)}
                disabled={index >= total - 1}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-40"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}