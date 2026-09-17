import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { DIGITAL_BANDS } from "@/components/catalog/FilterSidebar";
import { DigitalCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";

export default function DigitalCatalog() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="DigitalProduct"
        title="Digital Products"
        sectionLabel="Digital Products"
        priceBandsConfig={DIGITAL_BANDS}
        priceAccessor={(d) => d.price}
        freeAccessor={(d) => !!d.isFree || d.price === 0}
        nameAccessor={(d) => d.title}
        renderCard={(d) => <DigitalCard item={d} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}