import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Sparkles } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import HeroSlideshow from "@/components/home/HeroSlideshow";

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

function Stat({ value, label }) {
  return (
    <div>
      <div className="text-2xl md:text-3xl font-extrabold text-foreground">
        {hasText(value) ? value : <span className="text-muted-foreground/40">—</span>}
      </div>
      <div className="text-sm text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

// Every figure here is read from the live catalogue (useHomeData → catalogCounts),
// never typed in: the headline numbers always match what the site actually lists.
// A rating appears only once approved reviews from real accounts exist, and no
// audience/social-proof figure is shown at all while the catalogue cannot back one.
export default function Hero({ setting, publishedBookCount = 0, digitalProductCount = 0, rating = null }) {
  const s = setting || {};
  const hasRealRating = !!rating && rating.count > 0;
  const ratingValue = hasRealRating ? Number(rating.average).toFixed(1) : "";
  // The subhead carries the live story count, so it can never drift from the
  // catalogue: {stories} in the stored copy is replaced with today's number.
  const subText = hasText(s.heroSubtext)
    ? s.heroSubtext.replace("{stories}", String(publishedBookCount))
    : "";

  return (
    <section id="top" className="container-pad mx-auto max-w-pad pt-12 md:pt-20 pb-20 md:pb-28">
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        {/* Left */}
        <div className="animate-fade-up">
          {hasText(s.heroEyebrow) && (
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-6">
              <Sparkles className="w-4 h-4" />
              {s.heroEyebrow}
            </span>
          )}

          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.05] text-foreground text-balance">
            {renderHeadline(s.heroHeadline, s.heroHighlight)}
          </h1>

          {hasText(subText) && (
            <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">
              {subText}
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/books"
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

          {(() => {
            const stats = [
              publishedBookCount > 0 ? { value: String(publishedBookCount), label: "Read-along stories" } : null,
              digitalProductCount > 0 ? { value: String(digitalProductCount), label: "Digital products" } : null,
              hasRealRating ? { value: ratingValue, label: "Avg. Reader Rating" } : null,
            ].filter(Boolean);
            if (stats.length === 0) return null;
            return (
              <div className="mt-10 flex items-center gap-8">
                {stats.flatMap((st, i) => [
                  i > 0 ? <div key={`d-${st.label}`} className="w-px h-10 bg-border" /> : null,
                  <Stat key={st.label} value={st.value} label={st.label} />,
                ])}
              </div>
            );
          })()}
        </div>

        {/* Right */}
        <div className="relative animate-fade-up" style={{ animationDelay: "0.1s" }}>
          <HeroSlideshow />

          {/* Floating: the real reader rating, once approved reviews exist */}
          {hasRealRating && (
            <div className="absolute -right-3 md:-right-6 top-8 glass rounded-2xl border border-border/60 soft-shadow p-4 w-48">
              <div className="flex items-center gap-1 text-accent mb-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <div className="font-extrabold text-foreground text-lg leading-tight">{ratingValue}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                from {rating.count} reader {rating.count === 1 ? "review" : "reviews"}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}