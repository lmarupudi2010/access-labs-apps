import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Sparkles } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import { showCount } from "@/lib/catalogCounts";
import HeroBookSlideshow from "@/components/home/HeroBookSlideshow";
import LibraryCountStrip from "@/components/home/LibraryCountStrip";

const DEFAULT_HEADLINE = "Read-along stories, printables and safety tools for ages 3–12";
const DEFAULT_HIGHLIGHT = "Read-along stories";

function renderHeadline(headline, highlight) {
  if (!hasText(headline)) return <span className="text-muted-foreground/40">—</span>;
  if (!hasText(highlight)) return headline;
  const parts = String(headline).split(highlight);
  if (parts.length === 1) return headline;
  return parts.map((p, i) => (
    <React.Fragment key={i}>
      {p}
      {i < parts.length - 1 && <span className="text-accent">{highlight}</span>}
    </React.Fragment>
  ));
}

// The top of the home page: one promise, one subhead counted live from the
// catalogue, two buttons, and one true trust line. The image is a real book
// from the library — a free title when one exists, so "Start reading free"
// actually opens something a parent can read without paying.
export default function Hero({
  setting,
  publishedBookCount = 0,
  coloringBookCount = 0,
  digitalBookCount = 0,
  libraryBookCount = 0,
  freeBook = null,
  rating = null,
  books = [],
}) {
  const s = setting || {};
  const hasRealRating = !!rating && rating.count > 0;

  // "Start reading free" opens one free read-along title, and falls back to the
  // library when the catalogue holds no free book.
  const startTo = freeBook ? `/books/${freeBook.slug || freeBook.id}` : "/books";

  // The subhead's number is the shared stories definition — the published books
  // that have read-along pages — read from the catalogue and never typed. It is
  // shown with a "+" so the sentence stays true as new titles publish. While it
  // is still loading, or when nothing is published, the sentence simply carries
  // no number rather than a false zero.
  const storyCount = showCount(publishedBookCount);
  const subText = `${
    storyCount ? `${storyCount} original illustrated stories ` : "Original illustrated stories "
  }your child can read along with, plus printable activities and family safety guides.`;

  return (
    <section id="top" className="container-pad mx-auto max-w-pad lg:max-w-[1600px] pt-12 md:pt-20 lg:pt-6 pb-16 md:pb-24 lg:pb-8">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-10 lg:gap-14 items-center">
        {/* Left: the promise */}
        <div className="animate-fade-up">
          {/* Top-left of the page: what the library actually holds, above the
              read-along promise it leads with. */}
          <LibraryCountStrip
            storyCount={libraryBookCount}
            coloringCount={coloringBookCount}
            digitalCount={digitalBookCount}
          />
          {hasText(s.heroEyebrow) && (
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-6">
              <Sparkles className="w-4 h-4" />
              {s.heroEyebrow}
            </span>
          )}

          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.05] text-foreground text-balance">
            {renderHeadline(s.heroHeadline || DEFAULT_HEADLINE, s.heroHighlight || DEFAULT_HIGHLIGHT)}
          </h1>

          <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">{subText}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to={startTo}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
            >
              Start reading free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/books#browse-by-age"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors"
            >
              Browse by age
            </Link>
          </div>

          <p className="mt-5 text-sm text-muted-foreground">
            Original stories by Rao Marupudi and Namu Marupudi · No ads in our stories · Read on any device
          </p>
        </div>

        {/* Right: one real book from the library */}
        <div className="relative animate-fade-up" style={{ animationDelay: "0.1s" }}>
          {hasRealRating && (
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-card border border-border px-3.5 py-1.5 text-sm font-semibold text-foreground soft-shadow">
              <Star className="w-4 h-4 text-accent fill-current" />
              {Number(rating.average).toFixed(1)}
              <span className="font-normal text-muted-foreground">
                from {rating.count} reader {rating.count === 1 ? "review" : "reviews"}
              </span>
            </div>
          )}

          {/* One featured title at a time, changing every six seconds. */}
          <HeroBookSlideshow books={books} />
        </div>
      </div>
    </section>
  );
}