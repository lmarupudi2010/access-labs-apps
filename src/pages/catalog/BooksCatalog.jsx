import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { BookCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";
import AiBookRecommendations from "@/components/catalog/AiBookRecommendations";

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
          { key: "ageRange", label: "Age Group", accessor: (b) => b.ageRange },
          { key: "readingLevel", label: "Reading Level", accessor: (b) => b.readingLevel },
          { key: "theme", label: "Theme", accessor: (b) => b.themes, splitOn: "," },
        ]}
        priceAccessor={(b) => b.price}
        freeAccessor={(b) => !!b.isFree || b.price === 0}
        nameAccessor={(b) => b.title}
        searchFields={(b) => [b.title, b.themes, b.ageRange, b.readingLevel]}
        renderCard={(b) => <BookCard book={b} />}
        topSlot={({ selectedValues, filtered }) => (
          <AiBookRecommendations selectedValues={selectedValues} books={filtered} />
        )}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}