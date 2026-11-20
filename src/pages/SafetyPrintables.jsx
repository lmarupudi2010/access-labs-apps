import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Pencil, ShieldCheck } from "lucide-react";
import SafetyPdfButton from "@/components/safety/SafetyPdfButton";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import SafetyFilters from "@/components/safety/SafetyFilters";
import SafetyPrintableCard from "@/components/safety/SafetyPrintableCard";
import WeeklySafetyFree from "@/components/safety/WeeklySafetyFree";
import SeasonalNowStrip from "@/components/safety/SeasonalNowStrip";
import SeasonalTipSection from "@/components/safety/SeasonalTipSection";
import SafetyRecommendations from "@/components/safety/SafetyRecommendations";
import SafetyQuiz from "@/components/safety/SafetyQuiz";
import CountrySelector from "@/components/safety/CountrySelector";
import OtherCountryForm from "@/components/safety/OtherCountryForm";
import useCountryContext from "@/hooks/useCountryContext";
import { SAFETY_FILL_FORMS } from "@/config/safetyFillForms";
import {
  countActiveFilters,
  countryOptionsFrom,
  matchesFilters,
} from "@/lib/safetyPrintables";
import { applySeo } from "@/lib/seo";

const EMPTY_FILTERS = {
  categories: [],
  bands: [],
  formats: [],
  audiences: [],
  languages: [],
  countries: [],
  hazards: [],
};

// Drive-on-left countries see the "Look Right First" road twin; everyone else
// (and unknown/Other) sees "Look Left First".
const DRIVE_ON_LEFT = new Set(["UK", "IE", "IN", "AU", "NZ", "ZA", "SG", "JP"]);

// Public home of the Family Safety Printables: every published sheet with
// country / language / age / category / hazard / format filters, the week's free
// printable when one is flagged, a region-aware seasonal strip, and the
// fill-in-your-browser tools. Readable without signing in.
export default function SafetyPrintables() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const ctx = useCountryContext();
  const [items, setItems] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  useEffect(() => {
    let cancelled = false;
    base44.entities.SafetyPrintable
      .filter({ status: "published" }, "-created_date", 200)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applySeo({
      title: "Family Safety Printables — free to print and fill in",
      description:
        "Free family safety printables: emergency contact sheets, safe-adult worksheets, fire escape plans and conversation cards, to print or fill in.",
      path: "/safety-printables",
      type: "website",
    });
  }, []);

  const wantedVariant = DRIVE_ON_LEFT.has(ctx.code) ? "look-right" : "look-left";
  const weekly = useMemo(() => {
    const free = (items || []).filter((item) => item.is_weekly_free);
    if (free.length === 0) return null;
    return free.find((item) => item.traffic_side_variant === wantedVariant) || free[0];
  }, [items, wantedVariant]);
  const visible = useMemo(
    () => (items || []).filter((item) => matchesFilters(item, filters)),
    [items, filters]
  );
  const countryOptions = useMemo(
    () => countryOptionsFrom(items, ctx.countries),
    [items, ctx.countries]
  );
  const activeCount = countActiveFilters(filters);
  const recContext = useMemo(
    () => ({
      code: ctx.code,
      region: ctx.region,
      hemisphere: ctx.hemisphere,
      trafficSide: ctx.trafficSide,
      paperSize: ctx.paperSize,
      defaultLanguage: ctx.defaultLanguage,
      language: ctx.language,
      countryLabel: ctx.current?.label || "",
    }),
    [ctx.code, ctx.region, ctx.hemisphere, ctx.trafficSide, ctx.paperSize, ctx.defaultLanguage, ctx.language, ctx.current]
  );

  if (settingLoading || items === null) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <header className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
              <ShieldCheck className="w-3.5 h-3.5" /> Family Safety Printables
            </span>
            <CountrySelector
              value={ctx.code}
              onChange={ctx.setCode}
              options={ctx.countries.map((c) => ({ code: c.code, label: c.label }))}
            />
            {ctx.code === "OTHER" ? (
              <OtherCountryForm overrides={ctx.otherOverrides} onChange={ctx.setOtherOverride} />
            ) : null}
          </div>
          <h1 className="mt-4 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight">
            Safety sheets you can print today
          </h1>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Everything here is free. We guessed your country from your browser — change it above to
            match the emergency numbers, paper size and seasonal sheets to where you live. Your
            choice stays in this browser only.
          </p>
        </header>

        <SafetyRecommendations items={items} context={recContext} />

        <SeasonalNowStrip
          items={items}
          hemisphere={ctx.hemisphere}
          region={ctx.region}
          countryCode={ctx.code}
        />

        <SeasonalTipSection
          hemisphere={ctx.hemisphere}
          region={ctx.region}
        />

        <SafetyQuiz items={items} />

        {weekly ? (
          <div className="mt-8">
            <WeeklySafetyFree record={weekly} />
          </div>
        ) : null}

        <div className="mt-10 grid lg:grid-cols-[260px_1fr] gap-8 items-start">
          <div className="lg:sticky lg:top-24">
            <SafetyFilters
              filters={filters}
              onChange={setFilters}
              onClear={() => setFilters(EMPTY_FILTERS)}
              activeCount={activeCount}
              countryOptions={countryOptions}
            />
          </div>

          <div>
            <p className="text-sm text-muted-foreground mb-5">
              Showing {visible.length} of {items.length}{" "}
              {items.length === 1 ? "printable" : "printables"}
            </p>

            {visible.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
                <FileText className="w-9 h-9 text-muted-foreground/40 mx-auto mb-3" strokeWidth={1.5} />
                <h2 className="font-bold text-foreground">
                  {items.length === 0 ? "No printables published yet" : "Nothing matches those filters"}
                </h2>
                <p className="mt-2 text-muted-foreground">
                  {items.length === 0
                    ? "New safety printables will appear here as they are published."
                    : "Try clearing a filter or two."}
                </p>
                {activeCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                    className="mt-5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    Clear filters
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {visible.map((item) => (
                  <SafetyPrintableCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>
        </div>

        <section className="mt-14 rounded-3xl bg-primary/5 border border-primary/15 p-6 md:p-8">
          <h2 className="font-display text-2xl font-extrabold text-foreground">
            Fill in and print straight away
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground leading-relaxed">
            Sheets you can type into right here, then print. They are built into a PDF on your own
            device — your information never leaves it. Emergency numbers for your chosen country are
            filled in for you to check.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Every download is three pages: the sheet, its cut-out cards, and how to use it.
          </p>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SAFETY_FILL_FORMS.filter((form) => !form.draft).map((form) => (
              <div
                key={form.id}
                className="rounded-2xl bg-card border border-border p-5 hover:border-primary/30 transition-colors"
              >
                <Pencil className="w-4 h-4 text-coral" />
                <h3 className="mt-3 font-bold text-foreground leading-tight">
                  <Link to={`/safety-printables/fill/${form.id}`} className="hover:text-primary">
                    {form.title}
                  </Link>
                </h3>
                <p className="mt-1.5 text-xs text-muted-foreground">{form.ages}</p>
                <div className="mt-3">
                  <SafetyPdfButton
                    form={form}
                    label="Download PDF"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-coral hover:text-coral/80 disabled:opacity-60 transition-colors"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}