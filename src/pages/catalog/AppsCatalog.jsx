import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { AppCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";

export default function AppsCatalog() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="App"
        title="Apps"
        sectionLabel="Apps"
        priceAccessor={(a) => a.price}
        freeAccessor={(a) => a.price === 0}
        nameAccessor={(a) => a.name}
        renderCard={(a) => <AppCard app={a} />}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}