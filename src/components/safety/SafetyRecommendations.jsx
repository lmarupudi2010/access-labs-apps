import React, { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { recommendSafetyPrintables } from "@/lib/safetyRecommend";
import SafetyPrintableCard from "@/components/safety/SafetyPrintableCard";

// Personalised picks for the safety hub. Ranks every published sheet by the
// visitor's detected country, in-season hazards, traffic side, paper size and
// language, and shows the top matches with a short reason each. Renders only
// when there are at least two ranked picks, so it never shows a single lonely
// card.
export default function SafetyRecommendations({ items, context }) {
  const { code, region, hemisphere, trafficSide, paperSize, defaultLanguage, language, countryLabel } =
    context || {};
  const recs = useMemo(
    () => recommendSafetyPrintables(items, context, { limit: 4 }),
    [items, code, region, hemisphere, trafficSide, paperSize, defaultLanguage, language, countryLabel]
  );

  if (recs.length < 2) return null;

  return (
    <section className="mt-8 rounded-3xl border border-coral/20 bg-gradient-to-br from-coral/5 to-accent/5 p-6 md:p-7">
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-coral/10 text-coral shrink-0">
          <Sparkles className="w-5 h-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-coral">Recommended for you</p>
          <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
            Picked for your country and season
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
            We rank every sheet by your country, the hazards in season where you are, your traffic
            side, paper size and language.
          </p>
        </div>
      </div>
      <div className="mt-5 grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {recs.map((rec) => (
          <div key={rec.item.id} className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-coral leading-snug">
              <Sparkles className="w-3 h-3 shrink-0 mt-0.5" />
              <span>{rec.reason}</span>
            </span>
            <SafetyPrintableCard item={rec.item} />
          </div>
        ))}
      </div>
    </section>
  );
}