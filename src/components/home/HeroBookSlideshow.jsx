import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { hasText } from "@/lib/homeUtils";

// One featured book at a time, changing every three seconds. The card itself
// never leaves the screen — only its contents swap — and the whole cover is
// always visible, fitted inside its frame, never cropped.
const INTERVAL_MS = 3000;

export default function HeroBookSlideshow({ books = [] }) {
  const list = useMemo(
    () => (books || []).filter((book) => hasText(resolveImage(book))),
    [books]
  );
  const count = list.length;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => clearInterval(id);
  }, [count]);

  if (count === 0) {
    return (
      <div className="rounded-3xl border border-border bg-card soft-shadow-lg aspect-[5/4] flex items-center justify-center">
        <BookOpen className="w-12 h-12 text-muted-foreground/30" strokeWidth={1.5} />
      </div>
    );
  }

  const book = list[Math.min(index, count - 1)];
  const to = hasText(book.slug) ? `/books/${book.slug}` : "/books";

  return (
    <div>
      <Link
        to={to}
        className="group flex items-stretch gap-5 md:gap-8 rounded-3xl overflow-hidden border border-border bg-card p-4 md:p-7 soft-shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {/* The cover frame keeps the book's own 3:4 shape, so it is always
            shown whole — large enough to read at a glance on a wide screen. */}
        <div
          key={book.id}
          className="hero-slide-fade w-[52%] md:w-[56%] shrink-0 rounded-2xl overflow-hidden bg-muted flex items-center justify-center"
        >
          <Image
            src={resolveImage(book)}
            alt={`Cover of ${book.title}`}
            className="w-full aspect-[3/4] object-contain"
            fittingType="contain"
          />
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-center py-1 md:py-2">
          <h2 className="font-display text-2xl md:text-4xl font-extrabold text-foreground leading-tight text-balance">
            {book.title}
          </h2>
          <p className="mt-2 text-sm md:text-base text-muted-foreground">
            {[hasText(book.author) ? `by ${book.author}` : null, book.ageRange]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <span className="mt-5 md:mt-7 inline-flex items-center gap-2 text-sm md:text-base font-semibold text-primary group-hover:text-accent transition-colors">
            Open the story
            <ArrowRight className="w-4 h-4 md:w-5 md:h-5 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </Link>

      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {list.map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${item.title}`}
              aria-current={i === index ? "true" : undefined}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-6 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground/40"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}