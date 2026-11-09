import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Sparkles, Headphones } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import usePlans from "@/hooks/usePlans";
import HeroBookSlideshow from "@/components/home/HeroBookSlideshow";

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
export default function Hero({ setting, publishedBookCount = 0, rating = null, books = [], ageCoverage = null }) {
  const s = setting || {};
  const hasRealRating = !!rating && rating.count > 0;

  // The entry price of the family membership, read from the Plans entity so the
  // hero can never quote a figure the checkout does not charge. It sits here so
  // the price is on screen immediately, not four screens down.
  const { plans } = usePlans();
  const membership =
    plans.find((plan) => /access labs family/i.test(plan.name) && plan.monthly) ||
    plans.find((plan) => !plan.isFree && !plan.isSchool && plan.monthly && plan.yearly) ||
    null;

  // The promise states only the ages the published stories really cover: the
  // full 0 to 13 once books reach both ends, otherwise the standing 3 to 12.
  const coversAll = ageCoverage && ageCoverage.min <= 0 && ageCoverage.max >= 13;
  const agePromise = coversAll
    ? `For ages ${ageCoverage.min} to ${ageCoverage.max}`
    : "For ages 3 to 12";

  const freeBook = (books || []).find((b) => b.isFree === true) || null;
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
    <section id="top" className="container-pad mx-auto max-w-pad lg:max-w-[1600px] pt-12 md:pt-20 lg:pt-6 pb-16 md:pb-24 lg:pb-8">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-10 lg:gap-14 items-center">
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

          <p className="mt-3 flex items-start gap-2 text-base font-semibold text-foreground">
            <Headphones className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            Choose from five narrator voices and three reading speeds.
          </p>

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

          {membership && (
            <p className="mt-4 text-sm">
              <Link
                to="/membership"
                className="font-semibold text-primary underline underline-offset-2 hover:text-accent transition-colors"
              >
                Membership from {membership.monthly.label}
                {membership.monthly.cadence}
              </Link>
            </p>
          )}

          <p className="mt-5 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{agePromise}</span>
            <span aria-hidden="true" className="mx-2">·</span>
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

          {/* One featured title at a time, changing every three seconds. */}
          <HeroBookSlideshow books={books} />
        </div>
      </div>
    </section>
  );
}