import React from "react";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";

// One book cover, drawn the same way everywhere: the frame decides the shape and
// the whole cover is fitted inside it, so a cover is never cropped, stretched or
// squashed. The image is requested as a high-quality transform sized to the
// space it is actually drawn in, so it stays crisp on retina screens too.
export default function BookCover({ src, alt, className = "", imgClassName = "", zoom = false }) {
  const cover = typeof src === "string" ? src.trim() : "";

  return (
    <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
      {cover ? (
        <Image
          src={cover}
          alt={alt}
          className={`w-full h-full object-contain object-center ${zoom ? "transition-transform duration-500 group-hover:scale-[1.04]" : ""} ${imgClassName}`}
          fittingType="fit"
          quality={95}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <BookOpen className="w-10 h-10 text-muted-foreground/40" strokeWidth={1.5} />
      )}
    </div>
  );
}