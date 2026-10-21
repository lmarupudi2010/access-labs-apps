import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { DIGITAL_BANDS } from "@/components/catalog/FilterSidebar";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";
import GumroadScript from "@/components/catalog/GumroadScript";
import { isFreeProduct } from "@/lib/digitalProducts";
import AuthorSection from "@/components/home/AuthorSection";

const bySortOrder = (a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity);

export default function DigitalCatalog() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <GumroadScript />
      <CatalogLayout
        entityName="DigitalProduct"
        title="Digital Products"
        sectionLabel="Digital Products"
        priceBandsConfig={DIGITAL_BANDS}
        priceAccessor={(d) => d.price_usd}
        freeAccessor={(d) => isFreeProduct(d)}
        defaultSort={bySortOrder}
        nameAccessor={(d) => d.title}
        renderCard={(d) => <DigitalCatalogCard item={d} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}