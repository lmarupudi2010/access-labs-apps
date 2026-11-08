import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { hasText } from "@/lib/homeUtils";

// One featured book at a time, changing every three seconds. The cover is
// shown whole (never cropped) beside its title, and the whole card opens the
// story, so the hero always leads straight into a real book.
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
        key={book.id}
        className="hero-slide group flex items-stretch gap-5 md:gap-6 rounded-3xl overflow-hidden border border-border bg-card p-4 md:p-5 soft-shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <div className="w-2/5 shrink-0 rounded-2xl overflow-hidden bg-muted flex items-center justify-center">
          <Image
            src={resolveImage(book)}
            alt={`Cover of ${book.title}`}
            className="w-full aspect-[3/4]"
            fittingType="contain"
          />
        </div>
        <div className="min-w-0 flex-1 flex flex-col justify-center py-1">
          <h2 className="font-display text-xl md:text-2xl font-extrabold text-foreground leading-snug text-balance">
            {book.title}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {[hasText(book.author) ? `by ${book.author}` : null, book.ageRange]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-accent transition-colors">
            Open the story
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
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