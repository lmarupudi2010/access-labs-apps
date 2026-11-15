import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, Download, Apple, Sun, Cookie, Moon, Info, ShoppingBasket, ChefHat, BadgeCheck, Filter, PlayCircle, Smile } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { downloadWeeklyMenuPdf } from "@/lib/weeklyMenuPdf";
import { hasText } from "@/lib/homeUtils";
import { AGE_BANDS } from "@/lib/ageBands";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import NutritionDisclaimer from "@/components/nutrition/NutritionDisclaimer";

// Menus are filed under the one site-wide band list. A band with no published
// menu yet simply offers nothing, rather than inventing its own label.
const BANDS = AGE_BANDS.map((band) => ({ slug: band.id, label: band.label }));

const MEALS = [
  { key: "breakfast", label: "Breakfast", Icon: Sun },
  { key: "lunch", label: "Lunch", Icon: Apple },
  { key: "snack", label: "Snack", Icon: Cookie },
  { key: "dinner", label: "Dinner", Icon: Moon },
];

const VIEWS = [
  { key: "week", label: "Week", Icon: CalendarDays },
  { key: "grocery", label: "Grocery list", Icon: ShoppingBasket },
  { key: "recipes", label: "Recipes", Icon: ChefHat },
];

const DIETARY_FILTERS = [
  { slug: "all", label: "All" },
  { slug: "nut-free", label: "Nut-free" },
  { slug: "dairy-free", label: "Dairy-free" },
  { slug: "vegetarian", label: "Vegetarian" },
  { slug: "gluten-free", label: "Gluten-free" },
  { slug: "egg-free", label: "Egg-free" },
  { slug: "vegan", label: "Vegan" },
];

const dietLabel = (slug) => (DIETARY_FILTERS.find((f) => f.slug === slug) || {}).label || slug;

export default function WeeklyMenuSection() {
  // The menus carry the same disclaimer as the nutrition pages, and a
  // "Reviewed by" line only when a reviewer name and date are stored.
  const { setting } = useSiteSetting();
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [band, setBand] = useState("3-5");
  const [view, setView] = useState("week");
  const [dietFilter, setDietFilter] = useState("all");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    base44.entities.WeeklyMenu
      .filter({ isPublished: true }, { sort: "sortOrder", limit: 10 })
      .then((page) => { if (!cancelled) setMenus(page.items || []); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const menuHasTag = (menu, tag) =>
    Array.isArray(menu?.dietary_tags) && menu.dietary_tags.includes(tag);

  // Age bands that satisfy the active dietary filter.
  const bandsForFilter = useMemo(() => {
    if (dietFilter === "all") return BANDS;
    return BANDS.filter((b) => {
      const m = menus.find((x) => x.age_band === b.slug);
      return menuHasTag(m, dietFilter);
    });
  }, [menus, dietFilter]);

  const filterHasMatch = dietFilter === "all" || bandsForFilter.length > 0;

  const applyDietFilter = (slug) => {
    setDietFilter(slug);
    if (slug !== "all") {
      const matching = BANDS.filter((b) => {
        const m = menus.find((x) => x.age_band === b.slug);
        return menuHasTag(m, slug);
      });
      if (matching.length > 0 && !matching.some((b) => b.slug === band)) {
        setBand(matching[0].slug);
      }
    }
  };

  const active = useMemo(
    () => menus.find((m) => m.age_band === band) || null,
    [menus, band]
  );

  const handleDownload = () => {
    if (!active) return;
    setDownloading(true);
    try { downloadWeeklyMenuPdf(active); } finally { setDownloading(false); }
  };

  const hasGrocery = Array.isArray(active?.grocery_list) && active.grocery_list.length > 0;
  const hasRecipes = Array.isArray(active?.recipes) && active.recipes.length > 0;
  const video = String(active?.video_url || "").trim();
  const isMp4 = /\.mp4($|\?)/i.test(video);

  return (
    <section className="mt-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-accent/15 text-accent-foreground">
            <CalendarDays className="w-3.5 h-3.5" /> Weekly Menus
          </span>
          <h2 className="mt-3 font-display text-2xl md:text-3xl font-extrabold text-foreground">
            A full week of meals, planned by age
          </h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Seven days of breakfast, lunch, snack, and dinner for each age band — plus a grocery list,
            simple recipes, and calm picky-eater strategies. Read it here or download the printable to keep on your fridge.
          </p>
          <NutritionDisclaimer
            className="mt-3 text-sm text-muted-foreground max-w-2xl"
            reviewer={setting?.nutritionReviewerName}
            reviewedOn={setting?.nutritionReviewedOn}
          />
        </div>
      </div>

      {/* Dietary filter */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground mr-1">
          <Filter className="w-3.5 h-3.5" /> Dietary:
        </span>
        {DIETARY_FILTERS.map((f) => (
          <button
            key={f.slug}
            type="button"
            onClick={() => applyDietFilter(f.slug)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              dietFilter === f.slug
                ? "bg-accent text-accent-foreground border-accent"
                : "bg-card text-foreground border-border hover:border-accent"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Age bands (disabled when they don't satisfy the active dietary filter) */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {BANDS.map((b) => {
          const disabledBand = dietFilter !== "all" && !bandsForFilter.some((x) => x.slug === b.slug);
          return (
            <button
              key={b.slug}
              type="button"
              onClick={() => setBand(b.slug)}
              disabled={disabledBand}
              className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                band === b.slug
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:border-primary"
              } ${disabledBand ? "opacity-40 cursor-not-allowed" : ""}`}
            >
              {b.label}
            </button>
          );
        })}
      </div>

      {dietFilter !== "all" && !filterHasMatch && !loading && (
        <p className="mt-3 text-sm text-muted-foreground">
          We&rsquo;re adding {dietLabel(dietFilter).toLowerCase()} menus soon. In the meantime, our standard menus can be
          adapted with simple swaps — ask us and we&rsquo;ll help.
        </p>
      )}

      {loading ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          Loading this week&rsquo;s menu…
        </div>
      ) : !active ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          A weekly menu for this age is on the way. Check back soon.
        </div>
      ) : (
        <div className="mt-6">
          <div className="rounded-3xl bg-card border border-border p-6 md:p-8 soft-shadow">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xl md:text-2xl font-extrabold text-foreground">
                    {active.title}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary">
                    <BadgeCheck className="w-3.5 h-3.5" /> Age-appropriate
                  </span>
                </div>
                {active.diet_name && (
                  <div className="mt-1 text-sm font-semibold text-primary">{active.diet_name}</div>
                )}
                {Array.isArray(active.dietary_tags) && active.dietary_tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {active.dietary_tags.map((t) => (
                      <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-accent/15 text-accent-foreground">
                        {dietLabel(t)}
                      </span>
                    ))}
                  </div>
                )}
                {active.intro && (
                  <p className="mt-3 text-muted-foreground max-w-2xl">{active.intro}</p>
                )}
              </div>
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {downloading ? "Preparing…" : "Download PDF"}
              </button>
            </div>

            {/* Menu walkthrough video */}
            {hasText(video) && (
              <div className="mt-5 rounded-2xl overflow-hidden border border-border bg-black">
                <div className="flex items-center gap-2 px-4 py-2.5 bg-foreground text-background">
                  <PlayCircle className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-wide">Watch the walkthrough</span>
                </div>
                <div className="aspect-video w-full">
                  {isMp4 ? (
                    <video src={video} controls className="w-full h-full" />
                  ) : (
                    <iframe
                      src={video}
                      title={`${active.title} — menu walkthrough`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  )}
                </div>
              </div>
            )}

            {/* View toggle */}
            <div className="mt-6 flex flex-wrap gap-2">
              {VIEWS.map((v) => {
                const disabled = (v.key === "grocery" && !hasGrocery) || (v.key === "recipes" && !hasRecipes);
                const Icon = v.Icon;
                return (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setView(v.key)}
                    disabled={disabled}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                      view === v.key
                        ? "bg-foreground text-background border-foreground"
                        : "bg-card text-foreground border-border hover:border-foreground/40"
                    } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {v.label}
                  </button>
                );
              })}
            </div>

            {/* Week view */}
            {view === "week" && (
              <>
                <div className="mt-6 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {(active.days || []).map((d) => (
                    <div key={d.day} className="rounded-2xl border border-border bg-background/60 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-display font-bold text-foreground">{d.day}</h4>
                      </div>
                      <ul className="space-y-2.5">
                        {MEALS.map(({ key, label, Icon }) => (
                          <li key={key} className="flex items-start gap-2.5">
                            <span className="mt-0.5 w-7 h-7 rounded-lg bg-accent/15 text-accent-foreground flex items-center justify-center shrink-0">
                              <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
                              <div className="text-sm text-foreground leading-snug">{d[key] || "—"}</div>
                            </div>
                          </li>
                        ))}
                      </ul>
                      {d.notes && (
                        <p className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground italic">
                          {d.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {(active.nutritional_note || active.tips) && (
                  <div className="mt-6 grid md:grid-cols-2 gap-4">
                    {active.nutritional_note && (
                      <div className="rounded-2xl bg-secondary/50 border border-border p-5">
                        <div className="flex items-center gap-2 mb-2">
                          <Info className="w-4 h-4 text-primary" />
                          <h4 className="font-bold text-foreground">What this week delivers</h4>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">{active.nutritional_note}</p>
                      </div>
                    )}
                    {active.tips && (
                      <div className="rounded-2xl bg-secondary/50 border border-border p-5">
                        <div className="flex items-center gap-2 mb-2">
                          <Apple className="w-4 h-4 text-primary" />
                          <h4 className="font-bold text-foreground">Feeding tips</h4>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">{active.tips}</p>
                      </div>
                    )}
                  </div>
                )}

                {hasText(String(active.picky_eater_tips || "")) && (
                  <div className="mt-4 rounded-2xl bg-secondary/50 border border-border p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Smile className="w-4 h-4 text-primary" />
                      <h4 className="font-bold text-foreground">Picky-eater strategies</h4>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{active.picky_eater_tips}</p>
                  </div>
                )}
              </>
            )}

            {/* Grocery list view */}
            {view === "grocery" && hasGrocery && (
              <div className="mt-6">
                <p className="text-sm text-muted-foreground mb-4">
                  One shopping list for the whole week, for one child. Tick items off as you shop.
                </p>
                <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5">
                  {active.grocery_list.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-foreground">
                      <span className="mt-0.5 w-4 h-4 rounded border border-border shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recipes view */}
            {view === "recipes" && hasRecipes && (
              <div className="mt-6 grid md:grid-cols-2 gap-4">
                {active.recipes.map((r, i) => (
                  <div key={i} className="rounded-2xl border border-border bg-background/60 p-5">
                    <h4 className="font-display font-bold text-foreground">{r.name}</h4>
                    {Array.isArray(r.ingredients) && r.ingredients.length > 0 && (
                      <>
                        <div className="mt-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">Ingredients</div>
                        <ul className="mt-1.5 space-y-1">
                          {r.ingredients.map((ing, j) => (
                            <li key={j} className="text-sm text-foreground flex items-start gap-2">
                              <span className="text-accent mt-0.5">•</span> {ing}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {Array.isArray(r.steps) && r.steps.length > 0 && (
                      <>
                        <div className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">Steps</div>
                        <ol className="mt-1.5 space-y-1.5">
                          {r.steps.map((s, j) => (
                            <li key={j} className="text-sm text-foreground flex items-start gap-2">
                              <span className="font-bold text-primary shrink-0">{j + 1}.</span> {s}
                            </li>
                          ))}
                        </ol>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}