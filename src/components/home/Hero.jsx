import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Sparkles } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

const HERO_PHOTO =
  "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/d8c6f7b5d_generated_ebcb2266.jpg";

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

export default function Hero({ setting, apps }) {
  const s = setting || {};
  const featuredApp = (apps || []).find((a) => a.name === "SafeCircle") || (apps || [])[0];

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

          {hasText(s.heroSubtext) && (
            <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">
              {s.heroSubtext}
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/Catalog/Apps"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
            >
              Explore Apps
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/Catalog/Books"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors"
            >
              Browse Books
            </Link>
          </div>

          {(() => {
            const stats = [
              { value: s.statProducts, label: "Digital Products" },
              { value: s.statFamilies, label: "Families Served" },
              { value: s.statRating, label: "Avg. Rating" },
            ].filter((st) => hasText(st.value));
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
          <div className="relative rounded-3xl overflow-hidden soft-shadow-lg bg-muted">
            <Image
              src={HERO_PHOTO}
              alt="A family sharing a storybook and tablet in a sunlit home"
              className="w-full h-[360px] md:h-[480px] object-cover"
              fittingType="fill"
            />
          </div>

          {/* Floating: featured app */}
          <div className="absolute -left-3 md:-left-6 bottom-8 glass rounded-2xl border border-border/60 soft-shadow p-4 w-56">
            <div className="flex items-center gap-2 mb-3">
              <span className="px-2.5 py-1 rounded-full bg-accent text-accent-foreground text-[11px] font-bold uppercase tracking-wide">
                New Release
              </span>
            </div>
            {featuredApp ? (
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-muted shrink-0">
                  {featuredApp.imageUrl ? (
                    <Image src={featuredApp.imageUrl} alt={featuredApp.name} className="w-full h-full object-cover" fittingType="fill" />
                  ) : (
                    <div className="w-full h-full" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-foreground text-sm truncate">{featuredApp.name}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {featuredApp.tagline || "Featured app"}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground/60">No featured app yet</div>
            )}
          </div>

          {/* Floating: rating */}
          {hasText(s.statRating) && (
            <div className="absolute -right-3 md:-right-6 top-8 glass rounded-2xl border border-border/60 soft-shadow p-4 w-48">
              <div className="flex items-center gap-1 text-accent mb-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <div className="font-extrabold text-foreground text-lg leading-tight">{s.statRating}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Trusted by {hasText(s.statFamilies) ? s.statFamilies : "—"} users
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}