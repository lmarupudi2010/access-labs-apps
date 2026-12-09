import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Apple, HeartPulse, Salad } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import DietitianAdviceCard from "@/components/nutrition/DietitianAdviceCard";
import NutritionDisclaimer from "@/components/nutrition/NutritionDisclaimer";
import WeeklyMenuSection from "@/components/nutrition/WeeklyMenuSection";
import { applySeo } from "@/lib/seo";
import { AGE_BANDS as NUTRITION_BANDS, recordAgeRange } from "@/lib/ageBands";

// Nutrition Corner — nutrition advice for children aged 3 to 12, delivered as
// free printables. Each guide covers the recommended diet, its nutritional
// values, and what is best about those values for the age band. The same items
// also appear in the Printables catalogue under the "Dietitian Advice" category.
// The one site-wide band list, plus "All ages" for the full shelf.
const AGE_BANDS = [
  { slug: "all", label: "All ages", min: 0, max: 99 },
  ...NUTRITION_BANDS.map((band) => ({
    slug: band.id,
    label: band.label,
    min: band.min,
    max: band.max,
  })),
];

const PROMISES = [
  { Icon: HeartPulse, text: "Age-banded guidance, ages 3 to 12" },
  { Icon: Apple, text: "Whole-food focused, no fad diets" },
  { Icon: Salad, text: "Free to download, no email needed" },
];

export default function NutritionCorner() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [loading, setLoading] = useState(true);
  const [guides, setGuides] = useState([]);
  const [band, setBand] = useState("all");

  useEffect(() => {
    (async () => {
      try {
        const rows = await base44.entities.Printable.filter(
          { isPublished: true, category: "Dietitian Advice" },
          "sortOrder",
          200
        );
        setGuides(rows || []);
      } catch {
        setGuides([]);
      }
      setLoading(false);
    })();
    applySeo({
      title: "Nutrition Corner — Free Nutrition Guides for Kids",
      description:
        "Nutrition guides for children aged 3 to 12: recommended diets, nutritional values and what each nutrient does, as free printable sheets. General information for families, not medical advice.",
      path: "/nutrition",
    });
  }, []);

  const filtered = useMemo(() => {
    const b = AGE_BANDS.find((x) => x.slug === band);
    if (!b || b.slug === "all") return guides;
    return guides.filter((g) => {
      const range = recordAgeRange(g);
      if (!range) return false;
      return range[0] <= b.max && range[1] >= b.min;
    });
  }, [guides, band]);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Nutrition Corner</span>
        </nav>

        <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-12">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
            <Apple className="w-3.5 h-3.5" /> Nutrition Corner
          </span>
          <h1 className="mt-5 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight max-w-3xl">
            Nutrition guidance for growing kids, ages 3 to 12
          </h1>
          <NutritionDisclaimer
            className="mt-3 text-sm text-muted-foreground max-w-2xl"
            reviewer={setting?.nutritionReviewerName}
            reviewedOn={setting?.nutritionReviewedOn}
          />
          <p className="mt-5 text-lg text-muted-foreground max-w-2xl">
            Simple, age-banded guides to what to feed your child, the nutritional values that matter,
            and why those nutrients help. Each guide is a free printable you can keep on the fridge.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {PROMISES.map(({ Icon, text }) => (
              <span
                key={text}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-card border border-border text-sm font-semibold text-foreground"
              >
                <Icon className="w-4 h-4 text-primary" strokeWidth={2} /> {text}
              </span>
            ))}
          </div>
        </header>

        <section className="mt-12">
          <div className="flex flex-wrap items-center gap-2">
            {AGE_BANDS.map((b) => (
              <button
                key={b.slug}
                type="button"
                onClick={() => setBand(b.slug)}
                className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                  band === b.slug
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-foreground border-border hover:border-primary"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <h2 className="mt-8 font-display text-2xl md:text-3xl font-extrabold text-foreground">
            {band === "all" ? "All nutrition guides" : `Guides for ${AGE_BANDS.find((b) => b.slug === band)?.label}`}
          </h2>

          {filtered.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Nutrition advice for this age is on the way. Check back soon.
            </div>
          ) : (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((item) => (
                <DietitianAdviceCard key={item.id} item={item} />
              ))}
            </div>
          )}

          <div className="mt-8">
            <Link to="/free-unpaid-printables" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              Browse all free printables <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        <WeeklyMenuSection />
      </div>
    </PageShell>
  );
}