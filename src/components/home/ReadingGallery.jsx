import React, { useRef, useState, useCallback, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Reading Together: illustrations from our own books, one per title, never
// repeated. Each picture carries the sentence printed on its page in the book
// record, so its description says what is actually happening in the art.
// Each illustration is credited to whichever author its own book record names,
// so a story is never credited to the other author.
function altFor(item) {
  const author = String(item.author || "").trim();
  return `${item.scene} — illustration from "${item.title}"${author ? ` by ${author}` : ""}`;
}

export default function ReadingGallery() {
  const scrollRef = useRef(null);
  const [tiles, setTiles] = useState([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("readingGalleryArt", {});
        const items = Array.isArray(res?.data?.items) ? res.data.items : [];
        if (!cancelled) setTiles(items);
      } catch {
        /* no illustrations available — the section stays hidden */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const goTo = useCallback(
    (i) => {
      const len = tiles.length;
      if (!len) return;
      setActive(((i % len) + len) % len);
    },
    [tiles.length]
  );

  const prev = () => goTo(active - 1);
  const next = () => goTo(active + 1);

  // Scroll the strip to the active tile
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const tile = container.children[active];
    if (tile) {
      container.scrollTo({ left: tile.offsetLeft, behavior: "smooth" });
    }
  }, [active]);

  if (tiles.length === 0) return null;

  return (
    <section id="reading-gallery" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad overflow-x-hidden py-16 md:py-20">
        <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance mb-2">
          Reading Together
        </h2>
        <p className="text-muted-foreground mb-8 max-w-xl">
          A peek inside the stories families read here — a different illustration from a different book in every frame.
        </p>

        <div className="relative min-w-0 max-w-full">
          {/* Edge fade hints */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-secondary/80 to-transparent z-10 hidden md:block" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-secondary/80 to-transparent z-10 hidden md:block" />

          <div
            ref={scrollRef}
            className="flex min-w-0 max-w-full gap-4 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar"
          >
            {tiles.map((item) => (
              <figure key={item.bookId} className="snap-start shrink-0 w-36 sm:w-44 md:w-48 m-0">
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden soft-shadow bg-muted">
                  <Image
                    src={item.imageUrl}
                    alt={altFor(item)}
                    className="w-full h-full object-cover"
                    fittingType="fill"
                  />
                </div>
                <figcaption className="mt-2 text-[11px] font-semibold leading-snug text-muted-foreground line-clamp-2">
                  {item.title}
                  {item.author ? ` · ${item.author}` : ""}
                </figcaption>
              </figure>
            ))}
          </div>

          {tiles.length > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="Previous illustration"
                className="absolute left-1 top-1/3 -translate-y-1/2 z-20 w-10 h-10 rounded-full glass text-foreground flex items-center justify-center soft-shadow hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next illustration"
                className="absolute right-1 top-1/3 -translate-y-1/2 z-20 w-10 h-10 rounded-full glass text-foreground flex items-center justify-center soft-shadow hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Navigation dots */}
        {tiles.length > 1 && (
          <div role="tablist" aria-label="Choose illustration" className="mt-4 flex justify-center gap-1.5 flex-wrap">
            {tiles.map((item, i) => (
              <button
                key={item.bookId}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Show illustration ${i + 1} of ${tiles.length}`}
                onClick={() => goTo(i)}
                className={`w-2.5 h-2.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  i === active ? "bg-primary w-6" : "bg-muted-foreground/40 hover:bg-muted-foreground/70"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}