import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { DIGITAL_BANDS } from "@/components/catalog/FilterSidebar";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";
import { isFreeProduct } from "@/lib/digitalProducts";
import AuthorSection from "@/components/home/AuthorSection";

const bySortOrder = (a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity);

export default function DigitalCatalog() {
  React.useEffect(() => {
    applySeo({
      title: "Digital downloads: eBooks, bundles & packs",
      description:
        "Download-in-an-instant eBooks, bundles and printable activity packs for ages 3 to 10, with read-along editions included.",
      path: "/Catalog/Digital",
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
        renderCard={(d) => <DigitalCatalogCard item={d} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}