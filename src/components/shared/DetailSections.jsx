import React, { useState } from "react";
import { X } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { sanitizeHtml } from "@/lib/sanitize";
import StoryContent from "@/components/shared/StoryContent";

export default function DetailSections({ storyText, specs, galleryImages }) {
  const gallery = Array.isArray(galleryImages) ? galleryImages.filter(Boolean) : [];
  const [activeIndex, setActiveIndex] = useState(null);
  const active = activeIndex === null ? null : gallery[activeIndex];

  const hasStory = hasText(storyText);
  const hasSpecs = hasText(specs);
  if (!hasStory && !hasSpecs && gallery.length === 0) return null;

  return (
    <div className="mt-12 space-y-12">
      {hasStory && (
        <section>
          <h2 className="text-2xl font-extrabold text-foreground mb-4">The Story</h2>
          <StoryContent storyText={storyText} />
        </section>
      )}

      {hasSpecs && (
        <section>
          <h2 className="text-2xl font-extrabold text-foreground mb-4">Full Specs</h2>
          <div className="rich-body max-w-3xl" dangerouslySetInnerHTML={{ __html: sanitizeHtml(specs) }} />
        </section>
      )}

      {gallery.length > 0 && (
        <section>
          <h2 className="text-2xl font-extrabold text-foreground mb-4">Gallery</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {gallery.map((url, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveIndex(i)}
                className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-square"
              >
                <Image src={url} alt={`Gallery image ${i + 1}`} className="w-full h-full object-cover" fittingType="fill" />
              </button>
            ))}
          </div>

          {active && (
            <div
              className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
              onClick={() => setActiveIndex(null)}
            >
              <button
                type="button"
                className="absolute top-4 right-4 text-white/90 hover:text-white"
                onClick={() => setActiveIndex(null)}
                aria-label="Close"
              >
                <X className="w-7 h-7" />
              </button>
              <img
                src={active}
                alt={`Gallery image ${activeIndex + 1} enlarged`}
                className="max-h-[85vh] max-w-full rounded-xl object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}