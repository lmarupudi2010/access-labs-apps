import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { sizedImageUrl } from "@/lib/coverUrl";
import { authorCreditName } from "@/lib/authors";

// One cover in the hero. The visible (active) cover is its own link to that
// title's page, so a click always opens the book on screen — the covers behind
// it are never clickable, so a click can't land on a title you can't see.
//
// The picture is the cover the scheduled refresh placed on the book
// (heroImageUrl), falling back to the book's own coverImageUrl. `priority` marks
// the first cover only: it loads eagerly, every other slide waits.
export default function HeroBookSlide({ book, href, active, previous, priority = false, onReady }) {
  const [failed, setFailed] = useState(false);
  const cover = book.heroImageUrl || resolveImage(book);
  const credit = authorCreditName(book.author);
  const alt = `Cover of ${book.title}${credit ? ` by ${credit}` : ""}`;

  const frame = `absolute inset-0 bg-card transition-opacity duration-300 motion-reduce:transition-none ${
    active ? "z-10 opacity-100" : previous ? "z-0 opacity-100" : "z-0 opacity-0"
  }`;

  const artwork = failed ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-muted p-8 text-center">
      <BookOpen className="h-12 w-12 text-primary/40" aria-hidden="true" />
      <span className="font-display text-3xl text-foreground">{book.title}</span>
    </div>
  ) : (
    <Image
      src={sizedImageUrl(cover)}
      alt={alt}
      fittingType="fit"
      className="h-full w-full object-contain"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "low"}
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
        {artwork}
      </div>
    );
  }

  return (
    <Link
      to={href}
      aria-label={`Open ${book.title}`}
      className={`${frame} group/cover block cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}
    >
      {artwork}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 opacity-0 transition-opacity duration-200 motion-reduce:transition-none group-hover/cover:opacity-100 group-focus-visible/cover:opacity-100">
        <span className="rounded-full bg-foreground/85 px-4 py-1.5 text-sm font-semibold text-background soft-shadow">
          View this book
        </span>
      </span>
    </Link>
  );
}