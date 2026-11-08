import React, { useState } from "react";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";

export default function HeroBookSlide({ book, active, previous, onReady }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      aria-hidden={!active}
      className={`absolute inset-0 bg-card transition-opacity duration-300 motion-reduce:transition-none ${
        active ? "z-10 opacity-100" : previous ? "z-0 opacity-100" : "z-0 opacity-0"
      }`}
    >
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-muted p-8 text-center">
          <BookOpen className="h-12 w-12 text-primary/40" aria-hidden="true" />
          <span className="font-display text-3xl text-foreground">{book.title}</span>
        </div>
      ) : (
        <Image
          src={resolveImage(book)}
          alt={active ? `Cover of ${book.title}` : ""}
          fittingType="fit"
          className="h-full w-full object-contain"
          loading="eager"
          fetchPriority={active ? "high" : "low"}
          decoding="async"
          onLoad={() => onReady(book.id)}
          onError={() => { setFailed(true); onReady(book.id); }}
        />
      )}
    </div>
  );
}