import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";

// One cover in the hero. The visible (active) cover is its own link to that
// title's page, so a click always opens the book on screen — the covers behind
// it are never clickable, so a click can't land on a title you can't see.
export default function HeroBookSlide({ book, href, active, previous, onReady }) {
  const [failed, setFailed] = useState(false);

  const frame = `absolute inset-0 bg-card transition-opacity duration-300 motion-reduce:transition-none ${
    active ? "z-10 opacity-100" : previous ? "z-0 opacity-100" : "z-0 opacity-0"
  }`;

  const cover = failed ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-muted p-8 text-center">
      <BookOpen className="h-12 w-12 text-primary/40" aria-hidden="true" />
      <span className="font-display text-3xl text-foreground">{book.title}</span>
    </div>
  ) : (
    <Image
      src={resolveImage(book)}
      alt={active ? `Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}` : ""}
      fittingType="fit"
      className="h-full w-full object-contain"
      loading="eager"
      fetchPriority={active ? "high" : "low"}
      decoding="async"
      onLoad={() => onReady(book.id)}
      onError={() => {
        setFailed(true);
        onReady(book.id);
      }}
    />
  );

  if (!active || !href) {
    return (
      <div aria-hidden={!active} className={frame}>
        {cover}
      </div>
    );
  }

  return (
    <Link
      to={href}
      aria-label={`Open ${book.title}`}
      className={`${frame} group/cover block cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}
    >
      {cover}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 opacity-0 transition-opacity duration-200 motion-reduce:transition-none group-hover/cover:opacity-100 group-focus-visible/cover:opacity-100">
        <span className="rounded-full bg-foreground/85 px-4 py-1.5 text-sm font-semibold text-background soft-shadow">
          View this book
        </span>
      </span>
    </Link>
  );
}