import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { DIGITAL_BANDS } from "@/components/catalog/FilterSidebar";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";
import { isFreeProduct } from "@/lib/digitalProducts";
import { categoryLabel } from "@/lib/categoryLabels";

// Coloring packs and bundles are always offered, even when a load has not
// returned one yet. The stored category values stay as they are.
const DIGITAL_CATEGORY_LABELS = {
  "Coloring Book": "Coloring packs",
  Bundle: "Bundles",
};

function digitalCategoryOptions(records) {
  const found = new Set(["Coloring Book", "Bundle"]);
  for (const record of records || []) {
    const category = String(record?.category || "").trim();
    if (category) found.add(category);
  }
  const rest = [...found]
    .filter((value) => value !== "Coloring Book" && value !== "Bundle")
    .sort((a, b) => a.localeCompare(b));
  return ["Coloring Book", "Bundle", ...rest];
}

function digitalCategoryLabel(value) {
  return DIGITAL_CATEGORY_LABELS[value] || categoryLabel(value);
}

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
        // Digital Products in the header opens this catalogue on Coloring packs
        // or Bundles. Those two stay in the category filter.
        valueFilters={[{
          key: "category",
          label: "Category",
          accessor: (d) => d.category,
          optionsFrom: digitalCategoryOptions,
          labelFor: digitalCategoryLabel,
        }]}
        renderCard={(d) => <DigitalCatalogCard item={d} />}
      />
    </PageShell>
  );
}