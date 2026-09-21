import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { BookOpen } from "lucide-react";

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

const TOTAL_TILES = 18;

function buildTiles(books) {
  const bookPool = (books || []).filter((b) => b.coverImageUrl);
  const tiles = [];
  let photoIdx = 0;
  let bookIdx = 0;
  for (let i = 0; i < TOTAL_TILES; i++) {
    // Odd indices are book covers; even indices are reading photos.
    // When books run out, the slot gracefully falls back to a photo.
    if (i % 2 === 1 && bookIdx < bookPool.length) {
      tiles.push({ type: "book", book: bookPool[bookIdx++] });
    } else {
      tiles.push({ type: "photo", src: READING_PHOTOS[photoIdx++ % READING_PHOTOS.length] });
    }
  }
  return tiles;
}

export default function ReadingGallery({ books }) {
  const tiles = buildTiles(books);

  return (
    <section id="reading-gallery" className="bg-secondary/40 border-y border-border scroll-mt-24">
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

          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar">
            {tiles.map((tile, i) => (
              <div key={i} className="snap-start shrink-0 w-36 sm:w-44 md:w-48">
                {tile.type === "book" ? (
                  <Link
                    to={`/Catalog/Books/${tile.book.id}`}
                    className="group block relative aspect-[3/4] rounded-2xl overflow-hidden soft-shadow bg-muted"
                  >
                    <Image
                      src={tile.book.coverImageUrl}
                      alt={tile.book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      fittingType="fill"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-foreground/90 via-foreground/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                      <div>
                        <div className="text-primary-foreground text-sm font-bold leading-tight line-clamp-2">
                          {tile.book.title}
                        </div>
                        {tile.book.author && (
                          <div className="text-primary-foreground/70 text-xs mt-0.5">
                            by {tile.book.author}
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div className="relative aspect-[3/4] rounded-2xl overflow-hidden soft-shadow bg-muted">
                    <Image
                      src={tile.src}
                      alt="A parent reading with a child"
                      className="w-full h-full object-cover"
                      fittingType="fill"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}