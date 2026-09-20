import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { BookCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";

export default function BooksCatalog() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="Book"
        title="Books & Guides"
        sectionLabel="Books"
        valueFilters={[
          { key: "category", label: "Category", accessor: (b) => b.category },
          { key: "theme", label: "Theme", accessor: (b) => b.themes, splitOn: "," },
          { key: "ageRange", label: "Age Range", accessor: (b) => b.ageRange },
        ]}
        priceAccessor={(b) => b.price}
        freeAccessor={(b) => !!b.isFree || b.price === 0}
        nameAccessor={(b) => b.title}
        searchFields={(b) => [b.title, b.themes, b.ageRange]}
        renderCard={(b) => <BookCard book={b} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}