import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { BookCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";
import AiBookRecommendations from "@/components/catalog/AiBookRecommendations";
import ColoringBooksButton from "@/components/shared/ColoringBooksButton";

export default function BooksCatalog() {
  React.useEffect(() => {
    applySeo({
      title: "Books & guides catalogue",
      description:
        "Every original title with its age range, themes and reading level, plus the parent guides that pair with our stories.",
      path: "/Catalog/Books",
    });
  }, []);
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
        freeAccessor={(b) => b.isFree === true}
        nameAccessor={(b) => b.title}
        searchFields={(b) => [b.title, b.category, b.themes, b.ageRange, b.readingLevel]}
        renderCard={(b) => <BookCard book={b} />}
        topSlot={({ selectedValues, filtered }) => (
          <>
            <div className="mb-6">
              <ColoringBooksButton />
            </div>
            <AiBookRecommendations selectedValues={selectedValues} books={filtered} />
          </>
        )}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}