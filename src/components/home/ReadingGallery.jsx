import React, { useRef, useState, useCallback, useEffect } from "react";
import { Image } from "@/components/ui/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

const READING_PHOTOS = [
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/743c63bd8_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/8a61a5c87_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/ebd83280e_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/7b20aeaa4_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/01ed03895_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/6b1914667_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/1355bc875_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/c5354bd47_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/279806490_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/8948f50dd_generated_image.png",
];

// 20 tiles — cycle through the available reading photos
const GALLERY_PHOTOS = Array.from(
  { length: 20 },
  (_, i) => READING_PHOTOS[i % READING_PHOTOS.length]
);

export default function ReadingGallery() {
  const scrollRef = useRef(null);
  const [active, setActive] = useState(0);

  const goTo = useCallback((i) => {
    const clamped =
      ((i % GALLERY_PHOTOS.length) + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length;
    setActive(clamped);
  }, []);

  const prev = useCallback(() => goTo(active - 1), [active, goTo]);
  const next = useCallback(() => goTo(active + 1), [active, goTo]);

  // Scroll the strip to the active tile
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const tile = container.children[active];
    if (tile) {
      container.scrollTo({ left: tile.offsetLeft, behavior: "smooth" });
    }
  }, [active]);

  return (
    <section
      id="reading-gallery"
      className="bg-secondary/40 border-y border-border scroll-mt-24"
    >
      <div className="container-pad mx-auto max-w-pad py-16 md:py-20">
        <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance mb-2">
          Reading Together
        </h2>
        <p className="text-muted-foreground mb-8 max-w-xl">
          A peek at the stories and moments families share — swipe through to explore.
        </p>

        <div className="relative">
          {/* Edge fade hints */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-secondary/80 to-transparent z-10 hidden md:block" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-secondary/80 to-transparent z-10 hidden md:block" />

          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar"
          >
            {GALLERY_PHOTOS.map((src, i) => (
              <div
                key={i}
                className="snap-start shrink-0 w-36 sm:w-44 md:w-48"
              >
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden soft-shadow bg-muted">
                  <Image
                    src={src}
                    alt="A parent reading with a child"
                    className="w-full h-full object-cover"
                    fittingType="fill"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Prev / Next arrows */}
          <button
            type="button"
            onClick={prev}
            aria-label="Previous image"
            className="absolute left-1 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full glass text-foreground flex items-center justify-center soft-shadow hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next image"
            className="absolute right-1 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full glass text-foreground flex items-center justify-center soft-shadow hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation dots */}
        <div
          role="tablist"
          aria-label="Choose gallery image"
          className="mt-4 flex justify-center gap-1.5 flex-wrap"
        >
          {GALLERY_PHOTOS.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Show image ${i + 1} of ${GALLERY_PHOTOS.length}`}
              onClick={() => goTo(i)}
              className={`w-2.5 h-2.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                i === active
                  ? "bg-primary w-6"
                  : "bg-muted-foreground/40 hover:bg-muted-foreground/70"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}