import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CloudRain, Sparkles, Sun, Wind } from "lucide-react";
import { featuredSeason } from "@/lib/safetySeasons";
import { ageBadgeLabel, formatLabel } from "@/lib/safetyPrintables";

const ICONS = { heatwave: Sun, monsoon: CloudRain, cyclone: Wind, festivals: Sparkles };

// Top-of-page strip for the India seasonal sheets. It follows the calendar:
// the season running now if any of its sheets are live, otherwise the next
// season that has one. Renders nothing while every sheet is still a draft.
export default function SeasonalNowStrip({ items }) {
  const featured = featuredSeason(items);
  if (!featured) return null;

  const Icon = ICONS[featured.season.key] || Sparkles;
  const running = featured.state === "active";

  return (
    <section className="mt-8 rounded-3xl border border-accent/30 bg-accent/5 p-6 md:p-7">
      <div className="flex items-start gap-3.5">
        <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-accent/15 text-coral shrink-0">
          <Icon className="w-5 h-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-coral">
            {running ? "Seasonal now" : "Coming up next"}
          </p>
          <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
            {featured.season.label} · {featured.season.window}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
            {running
              ? "This is the season for it — print these now, while the weather is still on your side."
              : "Starts soon — print these ahead of time so none of it becomes a scramble."}
          </p>
        </div>
      </div>

      <div className="mt-5 flex gap-4 overflow-x-auto hide-scrollbar pb-1">
        {featured.items.map((item) => (
          <Link
            key={item.id}
            to={`/safety-printables/${item.slug}`}
            className="min-w-[250px] max-w-[290px] rounded-2xl bg-card border border-border p-4 hover:-translate-y-0.5 hover:border-primary/30 transition-all"
          >
            <span className="text-[11px] font-bold uppercase tracking-wide text-primary/80">
              {formatLabel(item.format)}
            </span>
            <h3 className="mt-1 font-bold text-foreground leading-tight">{item.title}</h3>
            <p className="mt-1.5 text-xs text-muted-foreground">{ageBadgeLabel(item)}</p>
            <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              View &amp; print <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}