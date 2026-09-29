import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import PrintableCard from "@/components/shared/PrintableCard";
import AuthorSection from "@/components/home/AuthorSection";

export default function PrintablesCatalog() {
  const { setting, loading } = useSiteSetting();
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
        valueFilters={[
          { key: "category", label: "Category", accessor: (p) => p.category },
          { key: "theme", label: "Theme", accessor: (p) => p.themes, splitOn: "," },
          { key: "ageRange", label: "Age Range", accessor: (p) => p.ageRange },
        ]}
        renderCard={(p) => <PrintableCard item={p} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}