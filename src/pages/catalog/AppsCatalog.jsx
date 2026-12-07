import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { APP_BANDS, APP_BANDS_USD } from "@/components/catalog/FilterSidebar";
import { AppCard } from "@/components/catalog/CatalogCards";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import AppMembershipNote from "@/components/apps/AppMembershipNote";
import { appIsOpen } from "@/lib/appPricing";

export default function AppsCatalog() {
  React.useEffect(() => {
    applySeo({
      title: "Family safety & wellbeing apps",
      description:
        "SafeCircle, Nutri Plan 360, Health Plan 360 and the rest of our family apps: what each one does, what it costs and when it opens.",
      path: "/apps",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  // One currency per visitor (₹ in India, $ elsewhere): the price filter reads and
  // matches the very same stored price the card shows — no conversion either way.
  const currency = useVisitorCurrency();
  const inIndia = currency === "INR";
  const priceOf = (app) => (inIndia ? app.price : app.price_usd);

  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="App"
        title="Our Apps"
        sectionLabel="Apps"
        priceBandsConfig={inIndia ? APP_BANDS : APP_BANDS_USD}
        priceAccessor={priceOf}
        freeAccessor={(a) => priceOf(a) === 0}
        nameAccessor={(a) => a.name}
        searchFields={(a) => [a.name, a.tagline, a.description, a.themes, a.category]}
        valueFilters={[
          { key: "theme", label: "Theme", accessor: (a) => a.themes, splitOn: "," },
        ]}
        renderCard={(a) => <AppCard app={a} />}
        describeCount={(records) => {
          const open = records.filter(appIsOpen).length;
          if (open === 0) {
            const count = records.length;
            return count === 0 ? "No apps yet" : `${count} ${count === 1 ? "app" : "apps"} coming soon`;
          }
          return `${open} ${open === 1 ? "app" : "apps"} available`;
        }}
        headerSlot={() => <AppMembershipNote className="mt-4 max-w-2xl" />}
      />
    </PageShell>
  );
}