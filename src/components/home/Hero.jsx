import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Sparkles, BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { resolveImage } from "@/lib/recordImage";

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

// A template token only ever renders as the real number it stands for. If any
// token is left unfilled, the whole sentence is dropped rather than printed.
function fillTokens(text, stories) {
  if (!hasText(text)) return null;
  const filled = String(text).replace(/\{\s*stories\s*\}/gi, Number(stories || 0).toLocaleString());
  if (/\{[^}]*\}/.test(filled)) return null;
  return filled;
}

// The top of the home page: one promise, one number read live from the
// catalogue, two buttons, and one true trust line. The image is a real book
// from the library — a free title when one exists, so "Start reading free"
// actually opens something a parent can read without paying.
export default function Hero({ setting, publishedBookCount = 0, rating = null, books = [] }) {
  const s = setting || {};
  const hasRealRating = !!rating && rating.count > 0;

  const freeBook = (books || []).find((b) => b.isFree === true) || null;
  const heroBook = freeBook || (books || [])[0] || null;
  const startTo = freeBook && hasText(freeBook.slug) ? `/books/${freeBook.slug}` : "/books";

  // The admin's own subtext, with the live book count filled in for {stories}.
  // A token with no real number behind it is never printed: the sentence is
  // dropped and the counted line below is shown instead.
  const subText =
    fillTokens(s.heroSubtext, publishedBookCount) ||
    (publishedBookCount > 0
      ? `${publishedBookCount} original illustrated stories your child can read along with, plus printable activities and family safety guides.`
      : "Original illustrated stories your child can read along with, plus printable activities and family safety guides.");

  return (
    <section id="top" className="container-pad mx-auto max-w-pad pt-12 md:pt-20 pb-16 md:pb-24">
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        {/* Left: the promise */}
        <div className="animate-fade-up">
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
              to="/Browse"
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

          {heroBook && resolveImage(heroBook) ? (
            <Link
              to={hasText(heroBook.slug) ? `/books/${heroBook.slug}` : "/books"}
              className="group block rounded-3xl overflow-hidden border border-border bg-card soft-shadow-lg"
            >
              <div className="relative">
                <Image
                  src={resolveImage(heroBook)}
                  alt={`Cover of ${heroBook.title}`}
                  className="w-full aspect-[4/3] md:aspect-[5/4] object-cover"
                  fittingType="fill"
                />
                {freeBook && (
                  <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-card/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary backdrop-blur">
                    <BookOpen className="w-3.5 h-3.5" />
                    Free to read
                  </span>
                )}
              </div>
              <div className="p-5 md:p-6">
                <h2 className="font-display text-xl md:text-2xl font-extrabold text-foreground">
                  {heroBook.title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[hasText(heroBook.author) ? `by ${heroBook.author}` : null, heroBook.ageRange]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-accent transition-colors">
                  Open the story <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </span>
              </div>
            </Link>
          ) : (
            <div className="rounded-3xl border border-border bg-card soft-shadow-lg aspect-[5/4] flex items-center justify-center">
              <BookOpen className="w-12 h-12 text-muted-foreground/30" strokeWidth={1.5} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}