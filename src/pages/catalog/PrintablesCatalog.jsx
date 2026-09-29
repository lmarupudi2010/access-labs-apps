import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import PrintableCard from "@/components/shared/PrintableCard";
import AuthorSection from "@/components/home/AuthorSection";
import { usePageMeta } from "@/lib/seo";
import { printableAgeBands } from "@/lib/printables";

// Printables catalogue: the grid is filtered by age band and skill, with the
// category filter alongside. Downloads need no email — only the single weekly
// free printable is gated behind the newsletter signup.
export default function PrintablesCatalog() {
  const { setting, loading } = useSiteSetting();

  usePageMeta({
    title: "Free Printables",
    description:
      "Free, printable worksheets, planners and checklists for families — colouring, vocabulary, feelings and family safety resources. No email needed to download.",
    path: "/Catalog/Printables",
  });

  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="Printable"
        title="Free Printables"
        sectionLabel="Free Printables"
        showPrice={false}
        priceAccessor={() => 0}
        freeAccessor={() => true}
        nameAccessor={(p) => p.title}
        searchFields={(p) => [p.title, p.description, p.themes, p.category, p.skill]}
        valueFilters={[
          {
            key: "age",
            label: "Age",
            accessor: (p) =>
              printableAgeBands(p)
                .map((b) => b.label)
                .join(","),
            splitOn: ",",
          },
          { key: "skill", label: "Skill", accessor: (p) => p.skill },
          { key: "category", label: "Category", accessor: (p) => p.category },
        ]}
        topSlot={() => (
          <div className="mb-6 rounded-2xl border border-accent/30 bg-accent/10 p-5">
            <p className="font-bold text-foreground">Downloads are free — no email needed</p>
            <p className="mt-1 text-sm text-foreground/80">
              Print as many as you like. The only printable that asks for an email is the one flagged
              &ldquo;Free this week&rdquo;.
            </p>
          </div>
        )}
        renderCard={(p) => <PrintableCard item={p} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}