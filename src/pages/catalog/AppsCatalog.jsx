import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { APP_BANDS } from "@/components/catalog/FilterSidebar";
import { AppCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";

export default function AppsCatalog() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="App"
        title="Our Apps"
        sectionLabel="Apps"
        priceBandsConfig={APP_BANDS}
        priceAccessor={(a) => a.price}
        freeAccessor={(a) => a.price === 0}
        nameAccessor={(a) => a.name}
        valueFilters={[
          { key: "theme", label: "Theme", accessor: (a) => a.themes, splitOn: "," },
        ]}
        renderCard={(a) => <AppCard app={a} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}