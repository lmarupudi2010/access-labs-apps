import React, { useEffect, useState, useCallback } from "react";
import { Image } from "@/components/ui/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Each picture has its own description of what is happening in it, and only the
// picture on screen carries that description — the rest are hidden from
// assistive technology, so the same sentence is never announced ten times.
const PHOTOS = [
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/743c63bd8_generated_image.png",
    alt: "A woman reading a book with a young girl on a living room sofa",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/8a61a5c87_generated_image.png",
    alt: "A woman reading a storybook to a young girl in a cozy armchair",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/ebd83280e_generated_image.png",
    alt: "A woman reading a bedtime story to a young girl tucked into bed",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/7b20aeaa4_generated_image.png",
    alt: "A man reading a book with a young boy on a porch swing",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/01ed03895_generated_image.png",
    alt: "A woman reading a picture book to a young girl on a garden bench",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/6b1914667_generated_image.png",
    alt: "A woman sharing a story with a young girl among the shelves of a public library",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/1355bc875_generated_image.png",
    alt: "A woman and a young girl reading a book together on a picnic blanket",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/c5354bd47_generated_image.png",
    alt: "A woman reading to a young girl by a window on a rainy day",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/279806490_generated_image.png",
    alt: "A man and a young girl laughing over a book inside a blanket fort",
  },
  {
    src: "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/8948f50dd_generated_image.png",
    alt: "A woman reading to a young girl and boy beside a fireplace",
  },
];

const ROTATE_MS = 5 * 60 * 1000;

export default function HeroPhotoRotator() {
  const [active, setActive] = useState(0);

  // Auto-rotate every ROTATE_MS; restarts the timer whenever `active` changes
  // (including manual selections), so the slideshow continues from the new image.
  useEffect(() => {
    const id = setInterval(() => {
      setActive((i) => (i + 1) % PHOTOS.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [active]);

  const goTo = useCallback((i) => {
    setActive(((i % PHOTOS.length) + PHOTOS.length) % PHOTOS.length);
  }, []);
  const prev = useCallback(() => goTo(active - 1), [active, goTo]);
  const next = useCallback(() => goTo(active + 1), [active, goTo]);

  return (
    <div>
      <div className="relative rounded-3xl overflow-hidden soft-shadow-lg bg-muted h-[360px] md:h-[480px] group">
        {PHOTOS.map((photo, i) => (
          <div
            key={photo.src}
            aria-hidden={i !== active}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              i === active ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image
              src={photo.src}
              alt={i === active ? photo.alt : ""}
              className="w-full h-full object-cover"
              fittingType="fill"
            />
          </div>
        ))}

        {/* Prev / Next arrows */}
        <button
          type="button"
          onClick={prev}
          aria-label="Previous image"
          className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full glass text-foreground flex items-center justify-center soft-shadow hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label="Next image"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full glass text-foreground flex items-center justify-center soft-shadow hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation dots */}
      <div
        role="tablist"
        aria-label="Choose hero image"
        className="mt-4 flex justify-center gap-2 flex-wrap"
      >
        {PHOTOS.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={`Show image ${i + 1} of ${PHOTOS.length}`}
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
  );
}