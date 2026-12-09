import React from "react";
import { Link } from "react-router-dom";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { DIGITAL_BANDS } from "@/components/catalog/FilterSidebar";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";
import { isFreeProduct, isBundleProduct, isColoringPackProduct, matchesDigitalCategory } from "@/lib/digitalProducts";
import { categoryLabel } from "@/lib/categoryLabels";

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
        valueFilters={[
          {
            key: "category",
            label: "Category",
            accessor: (d) => d.category,
            optionsFrom: (records) => {
              const extras = new Set();
              for (const record of records) {
                if (isColoringPackProduct(record) || isBundleProduct(record)) continue;
                const category = String(record.category || "").trim();
                if (category) extras.add(category);
              }
              return ["Coloring Packs", "Bundles", ...Array.from(extras).sort((a, b) => a.localeCompare(b))];
            },
            match: (item, value) => matchesDigitalCategory(item, value),
            labelFor: (opt) => (opt === "Coloring Packs" || opt === "Bundles" ? opt : categoryLabel(opt)),
          },
        ]}
        headerSlot={({ selectedValues }) => {
          const current = String((selectedValues.category || [])[0] || "");
          const chips = [
            { label: "All", to: "/catalog/digital", on: !current },
            { label: "Coloring Packs", to: "/catalog/digital?category=Coloring%20Packs", on: matchesDigitalCategory({ category: "Coloring Book" }, current) && current !== "" },
            { label: "Bundles", to: "/catalog/digital?category=Bundles", on: matchesDigitalCategory({ category: "Bundle" }, current) && current !== "" },
          ];
          return (
            <div className="mt-5 flex flex-wrap gap-2" role="navigation" aria-label="Digital product categories">
              {chips.map((chip) => (
                <Link
                  key={chip.label}
                  to={chip.to}
                  aria-current={chip.on ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold ${
                    chip.on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  }`}
                >
                  {chip.label}
                </Link>
              ))}
            </div>
          );
        }}
        renderCard={(d) => <DigitalCatalogCard item={d} />}
      />
    </PageShell>
  );
}