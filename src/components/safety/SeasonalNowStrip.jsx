import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sun, CloudRain, Wind, Sparkles, Flame, Waves, Snowflake, Zap, Activity } from "lucide-react";
import { seasonalNowItems, HAZARD_META } from "@/lib/safetySeasons";
import { ageBadgeLabel, formatLabel } from "@/lib/safetyPrintables";

const ICONS = {
  wind: Wind,
  rain: CloudRain,
  sun: Sun,
  activity: Activity,
  waves: Waves,
  flame: Flame,
  snow: Snowflake,
  zap: Zap,
  sparkles: Sparkles,
};

// Top-of-page strip for the sheets that are in season right now for the visitor's
// hemisphere + region. Replaces the old India-only strip with a region-aware one
// keyed on each printable's scope / hazards / season_months fields. Renders
// nothing when no sheet is in season (so it never points at a draft).
export default function SeasonalNowStrip({ items, hemisphere = "north", region = "", countryCode = "" }) {
  const entries = seasonalNowItems(items, { hemisphere, region, countryCode });
  if (!entries.length) return null;

  const groups = {};
  for (const entry of entries) {
    (groups[entry.hazard] ||= []).push(entry.record);
  }
  const hazardKeys = Object.keys(groups);

  return (
    <section className="mt-8 rounded-3xl border border-accent/30 bg-accent/5 p-6 md:p-7 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-coral">Seasonal now</p>
        <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
          Safety sheets for this season
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
          Based on the current month where you are. Print these now, while the weather is still on your side.
        </p>
      </div>

      {hazardKeys.map((key) => {
        const meta = HAZARD_META[key] || { label: key, icon: "sparkles" };
        const Icon = ICONS[meta.icon] || Sparkles;
        const recs = groups[key];
        return (
          <div key={key}>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-accent/15 text-coral shrink-0">
                <Icon className="w-4 h-4" />
              </span>
              <h3 className="font-bold text-foreground">{meta.label}</h3>
            </div>
            <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-1">
              {recs.map((item) => (
                <Link
                  key={item.id}
                  to={`/safety-printables/${item.slug}`}
                  className="min-w-[250px] max-w-[290px] rounded-2xl bg-card border border-border p-4 hover:-translate-y-0.5 hover:border-primary/30 transition-all"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wide text-primary/80">
                    {formatLabel(item.format)}
                  </span>
                  <h4 className="mt-1 font-bold text-foreground leading-tight">{item.title}</h4>
                  <p className="mt-1.5 text-xs text-muted-foreground">{ageBadgeLabel(item)}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    View &amp; print <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}