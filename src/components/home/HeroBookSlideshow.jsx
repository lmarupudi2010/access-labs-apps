import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { resolveImage } from "@/lib/recordImage";
import { hasText } from "@/lib/homeUtils";
import { booksLabel } from "@/lib/catalogCounts";
import { ageText } from "@/lib/ageBands";
import { authorCreditName } from "@/lib/authors";
import useHeroBookSlideshow from "@/hooks/useHeroBookSlideshow";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import HeroBookSlide from "@/components/home/HeroBookSlide";
import HeroBookControls from "@/components/home/HeroBookControls";

// A click opens the book itself, not its details page: the read-along reader,
// already set to Read for Me, so the story starts reading aloud.
function bookHref(book) {
  if (!book) return "/books";
  return `/read-along/${book.id}?mode=readToMe`;
}

// One stage for the covers and for the empty state: the hero reserves this box
// before the first cover loads, so the headline beside it never jumps.
const STAGE =
  "relative aspect-[4/5] max-h-[19rem] sm:max-h-none sm:aspect-square lg:aspect-auto lg:h-[calc((100svh-8rem)*0.9)] lg:min-h-[18rem] lg:max-h-[46rem]";

const SWIPE_THRESHOLD = 40;

// The artwork the hero shows: the cover the scheduled Drive refresh placed on
// the book (heroImageUrl), else the cover on the book's own record.
const coverOf = (book) => (book && book.heroImageUrl) || resolveImage(book);

export default function HeroBookSlideshow({ books = [] }) {
  const list = useMemo(() => books.filter((book) => hasText(coverOf(book))), [books]);
  const reducedMotion = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  // Rotation stops while the pointer or focus is on the card, so the cover a
  // visitor clicks is exactly the cover they are looking at.
  const [browsing, setBrowsing] = useState(false);
  const touchStart = useRef(null);
  const { current: book, currentIndex, previous, layers, ready, select, markLoaded } = useHeroBookSlideshow(
    list,
    paused || browsing || reducedMotion
  );

  if (!book) {
    return (
      <div className={`${STAGE} flex items-center justify-center rounded-3xl border border-border bg-card`}>
        <BookOpen className="h-12 w-12 text-muted-foreground/30" />
      </div>
    );
  }

  const href = bookHref(book);
  const step = (direction) => {
    if (list.length > 1) select(currentIndex + direction);
  };

  return (
    <div
      className="min-w-0 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured books"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          step(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          step(1);
        }
      }}
    >
      <div
        className="group overflow-hidden rounded-3xl border border-border bg-card soft-shadow-lg"
        onMouseEnter={() => setBrowsing(true)}
        onMouseLeave={() => setBrowsing(false)}
        onFocusCapture={() => setBrowsing(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setBrowsing(false);
        }}
      >
        {/* The cover stage. The cover on screen links straight to its own book
            page, and the arrows are its siblings, so neither swallows the
            other. Capped on a phone so the sample player and the pillars stay
            close to the top of the page; the cover is contained, never
            cropped. */}
        <div
          className={STAGE}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            const touch = event.changedTouches[0];
            touchStart.current = null;
            if (!start || !touch) return;
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            // Only a deliberate sideways swipe turns the page; a vertical drag
            // stays a scroll.
            if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
            step(dx < 0 ? 1 : -1);
          }}
        >
          {/* Previous artwork stays underneath until the loaded cover fades in. */}
          {layers.map((i) => (
            <HeroBookSlide
              key={list[i].id}
              book={list[i]}
              href={bookHref(list[i])}
              active={i === currentIndex}
              previous={i === previous}
              priority={i === 0}
              onReady={markLoaded}
            />
          ))}
          {!ready && <div role="status" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-muted"><span className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" /><span className="sr-only">Loading book cover…</span></div>}
          {list.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => select(currentIndex - 1)}
                aria-label="Previous book"
                className="absolute left-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/90 text-foreground soft-shadow transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => select(currentIndex + 1)}
                aria-label="Next book"
                className="absolute right-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/90 text-foreground soft-shadow transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
        <Link
          to={href}
          className="flex min-h-24 items-center justify-between gap-4 border-t border-border px-4 py-3 md:px-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <div className="min-w-0">
            <h2 className="line-clamp-2 font-display text-xl font-extrabold leading-tight text-foreground md:text-2xl">{book.title}</h2>
            <p className="mt-1 truncate text-sm text-muted-foreground">{[authorCreditName(book.author) ? `by ${authorCreditName(book.author)}` : null, ageText(book)].filter(Boolean).join(" · ")}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-primary transition-colors group-hover:text-accent">
            <span className="hidden sm:inline">Open the story</span><ArrowRight className="h-5 w-5" />
          </span>
        </Link>
      </div>
      <HeroBookControls
        books={list}
        index={currentIndex}
        paused={paused}
        reducedMotion={reducedMotion}
        onToggle={() => setPaused((value) => !value)}
        onSelect={select}
      />
      {/* The caption counts the covers really in the strip — the same list the
          "1 / N" counter and the dots are built from — so it always matches what
          the carousel is showing. No fixed number is written anywhere. */}
      {list.length > 0 && (
        <p className="mt-1 pl-1 text-sm text-muted-foreground">
          Featured covers from {booksLabel(list.length)}
        </p>
      )}
    </div>
  );
}