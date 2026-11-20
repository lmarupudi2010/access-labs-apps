import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { DIGITAL_BANDS } from "@/components/catalog/FilterSidebar";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";
import { isFreeProduct } from "@/lib/digitalProducts";

const bySortOrder = (a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity);

export default function DigitalCatalog() {
  React.useEffect(() => {
    applySeo({
      title: "Digital downloads: eBooks, bundles & packs",
      description:
        "Download-in-an-instant eBooks, book collections, bundles and printable activity packs for ages 3 to 13, with read-along editions included.",
      path: "/catalog/digital",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="DigitalProduct"
        title="Digital Products"
        sectionLabel="Digital Products"
        priceBandsConfig={DIGITAL_BANDS}
        priceAccessor={(d) => d.price_usd}
        freeAccessor={(d) => isFreeProduct(d)}
        defaultSort={bySortOrder}
        nameAccessor={(d) => d.title}
        searchFields={(d) => [d.title, d.category, d.description]}
        // The header's Print menu opens this catalogue already filtered (coloring
        // packs, activity packs and planners, bundles), so category is a filter.
        valueFilters={[{ key: "category", label: "Category", accessor: (d) => d.category }]}
        renderCard={(d) => <DigitalCatalogCard item={d} />}
      />
    </PageShell>
  );
}