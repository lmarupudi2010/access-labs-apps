import React from "react";
import { CalendarClock } from "lucide-react";
import useCountryContext from "@/hooks/useCountryContext";
import CountrySelector from "@/components/safety/CountrySelector";
import SafetyAlertList from "@/components/safety/SafetyAlertList";
import CountryNumbersCard from "@/components/safety/CountryNumbersCard";
import SeasonalTipSection from "@/components/safety/SeasonalTipSection";
import { safetyAlerts, seasonLabel } from "@/lib/safetyAlerts";

const SEASON_WORDS = { spring: "spring", summer: "summer", autumn: "autumn", winter: "winter" };

// Timely tips and alerts for the Safety Corner. The visitor's country (picked
// here, remembered in their own browser) sets the region, hemisphere and the
// emergency numbers; the month sets the season. Nothing is tracked.
export default function TimelySafetySection() {
  const ctx = useCountryContext();
  const now = new Date();
  const season = seasonLabel(ctx.hemisphere, now);
  const monthName = now.toLocaleString(undefined, { month: "long" });
  const alerts = safetyAlerts({
    hemisphere: ctx.hemisphere,
    region: ctx.region,
    numbers: ctx.emergencyNumbers,
    date: now,
  });

  return (
    <section className="mt-10">
      <div className="rounded-3xl border border-border bg-card p-6 md:p-8 soft-shadow">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-accent/15 text-coral shrink-0">
              <CalendarClock className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-coral">Right now</p>
              <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
                Timely tips &amp; alerts for your family
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
                {ctx.current?.label
                  ? `For ${ctx.current.label}, in ${monthName} — ${SEASON_WORDS[season]}. `
                  : ""}
                It all follows the country you pick here. Nothing on this page tracks where you are.
              </p>
            </div>
          </div>
          <CountrySelector value={ctx.code} onChange={ctx.setCode} options={ctx.countries} />
        </div>

        <div className="mt-6 grid lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
          <SafetyAlertList alerts={alerts} />
          <CountryNumbersCard
            numbers={ctx.emergencyNumbers}
            countryLabel={ctx.current?.label}
          />
        </div>
      </div>

      <SeasonalTipSection hemisphere={ctx.hemisphere} region={ctx.region} />
    </section>
  );
}