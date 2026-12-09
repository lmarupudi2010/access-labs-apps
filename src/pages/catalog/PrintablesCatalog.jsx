import React from "react";
import { Link } from "react-router-dom";
import { Download, Palette } from "lucide-react";
import { categoryLabel } from "@/lib/categoryLabels";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import PrintableCard from "@/components/shared/PrintableCard";
import ActivitySheetGallery from "@/components/printables/ActivitySheetGallery";
import { PRINTABLE_AGE_BANDS, PRINTABLE_SKILLS, matchesAgeBand, skillLabel } from "@/lib/printableFilters";
import { LANGUAGE_IDS, languageLabel, languagesComingSoon, recordLanguage } from "@/lib/languages";
import { applySeo } from "@/lib/seo";

// Free printables catalogue — filtered by age band and skill. Everything
// downloads without an email except the week's free printable, which is
// flagged on the record and gated in the card's own detail page.
export default function PrintablesCatalog() {
  const { setting, loading } = useSiteSetting();
  React.useEffect(() => {
    applySeo({
      title: "Free Unpaid Printables",
      description:
        "Free printable worksheets and family resources for ages 3–10: colouring, vocabulary, writing, feelings and safety. No email needed to download.",
      path: "/free-unpaid-printables",
    });
  }, []);
  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="Printable"
        title="Free Unpaid Printables"
        sectionLabel="Free Unpaid Printables"
        showPrice={false}
        priceAccessor={() => 0}
        freeAccessor={() => true}
        nameAccessor={(p) => p.title}
        searchFields={(p) => [p.title, p.category, p.description, p.themes, p.ageRange]}
        topSlot={({ records, selectedValues, onToggleValue }) => {
          const weekly = (records || []).find((p) => p.is_weekly_free);
          const coloringOn = (selectedValues?.skill || []).includes("Colouring");
          return (
            <>
              {/* The coloring books sit in this catalogue under the Colouring
                  skill, so one button takes a parent straight to them. */}
              <div className="mb-6">
                <button
                  type="button"
                  onClick={() => onToggleValue("skill", "Colouring")}
                  aria-pressed={coloringOn}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                    coloringOn
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-primary/30 bg-card text-primary hover:bg-primary/10"
                  }`}
                >
                  <Palette className="w-4 h-4" strokeWidth={1.9} />
                  {coloringOn ? "Showing coloring books" : `Go to ${categoryLabel("Coloring Books")}`}
                </button>
              </div>
              {weekly && (
                <div className="mb-8 rounded-2xl bg-coral/10 border border-coral/30 p-5 flex flex-wrap items-center gap-4">
                  <span className="w-11 h-11 rounded-xl bg-coral text-coral-foreground flex items-center justify-center shrink-0">
                    <Download className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-foreground">This week's free printable</p>
                    <p className="text-sm text-muted-foreground truncate">{weekly.title}</p>
                  </div>
                  <Link
                    to={`/catalog/printables/${weekly.id}`}
                    className="px-5 py-2.5 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 transition-colors"
                  >
                    Get it free
                  </Link>
                </div>
              )}
            </>
          );
        }}
        headerSlot={({ filtered }) => <ActivitySheetGallery records={filtered} />}
        valueFilters={[
          {
            key: "age",
            label: "Age",
            accessor: (p) => PRINTABLE_AGE_BANDS.filter((b) => matchesAgeBand(p, b.slug)).map((b) => b.label).join(","),
            splitOn: ",",
          },
          { key: "skill", label: "Skill", accessor: (p) => skillLabel(p.skill) },
          // Every language is offered; one with no sheets yet is marked coming soon.
          {
            key: "language",
            label: "Language",
            options: LANGUAGE_IDS,
            accessor: (p) => recordLanguage(p),
            labelFor: languageLabel,
            disabledWhen: (records) => languagesComingSoon(records, (p, id) => recordLanguage(p) === id),
          },
          { key: "category", label: "Category", accessor: (p) => p.category },
          { key: "theme", label: "Theme", accessor: (p) => p.themes, splitOn: "," },
        ]}
        renderCard={(p) => <PrintableCard item={p} />}
      />
    </PageShell>
  );
}

export { PRINTABLE_SKILLS };