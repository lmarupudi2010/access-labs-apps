import React, { useMemo } from "react";
import {
  Sun, Snowflake, Leaf, Sprout, Flame, Wind, Droplets, BellRing, Route,
  Phone, Car, Plug, Umbrella, Thermometer, Heart, Sparkles,
} from "lucide-react";
import { SEASON_TIPS, regionTips, seasonForMonth } from "@/lib/safetySeasonalTips";

const SEASON_ICON = { spring: Sprout, summer: Sun, autumn: Leaf, winter: Snowflake };
const TIP_ICONS = {
  bell: BellRing, route: Route, phone: Phone, car: Car, droplets: Droplets,
  sun: Sun, flame: Flame, plug: Plug, leaf: Leaf, snow: Snowflake, wind: Wind,
  umbrella: Umbrella, thermometer: Thermometer, heart: Heart, sparkles: Sparkles,
};

// Region-aware seasonal advice for the safety hub. Picks the current season
// from the visitor's hemisphere + the live month, layers any region-specific
// climate tip on top, and shows it as a short, original tip list. Purely
// presentational — no data is sent anywhere.
export default function SeasonalTipSection({ hemisphere = "north", region = "", date }) {
  const { season, tips } = useMemo(() => {
    const d = date || new Date();
    const s = seasonForMonth(d.getMonth() + 1, hemisphere);
    const base = (SEASON_TIPS[s] && SEASON_TIPS[s].tips) || [];
    const overlay = regionTips(region, s);
    return { season: s, tips: [...overlay, ...base] };
  }, [hemisphere, region, date]);

  if (!tips.length) return null;
  const SeasonIcon = SEASON_ICON[season] || Sun;
  const seasonLabel = (SEASON_TIPS[season] && SEASON_TIPS[season].label) || "This season";

  return (
    <section className="mt-8 rounded-3xl border border-primary/15 bg-primary/5 p-6 md:p-7">
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-primary/10 text-primary shrink-0">
          <SeasonIcon className="w-5 h-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-coral">Seasonal tips</p>
          <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
            {seasonLabel} safety for your family
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
            {region ? `Based on the season where you are in ${region}. ` : ""}Quick things worth doing this month.
          </p>
        </div>
      </div>
      <div className="mt-5 grid sm:grid-cols-2 gap-4">
        {tips.map((tip, i) => {
          const Icon = TIP_ICONS[tip.icon] || Sparkles;
          return (
            <div
              key={i}
              className={`rounded-2xl bg-card border p-4 flex items-start gap-3 ${
                tip.region ? "border-coral/30" : "border-border"
              }`}
            >
              <span
                className={`mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-xl shrink-0 ${
                  tip.region ? "bg-coral/10 text-coral" : "bg-accent/15 text-coral"
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <p className="text-sm text-foreground/90 leading-relaxed">{tip.text}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}