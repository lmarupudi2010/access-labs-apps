import React, { useEffect, useMemo, useState } from "react";
import { applySeo, faqJsonLd } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { fetchCatalogCounts, storiesShort } from "@/lib/catalogCounts";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ClubPlans from "@/components/club/ClubPlans";
import ClubFaq, { clubFaq } from "@/components/club/ClubFaq";
import usePlans from "@/hooks/usePlans";

// Membership: every tier we offer, from the Plans entity, with the library and
// the read-along stories behind them. The story count is the shared catalogue
// count — the same number the home page and the library show — never a typed one.
export default function ReadAlongClub() {
  const { setting, loading } = useSiteSetting();
  const { plans, loading: plansLoading } = usePlans();
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    fetchCatalogCounts()
      .then(setCounts)
      .catch(() => setCounts({ stories: 0 }));
  }, []);

  // The one shared stories count — the same figure the home page and the library
  // show — formatted by the shared formatter, never typed here.
  const stories = counts?.stories ?? null;
  const faq = useMemo(() => clubFaq(stories), [stories]);
  const storyLabel = storiesShort(stories);
  const storiesLine = storyLabel ? `all ${storyLabel}` : "every original story";

  useEffect(() => {
    applySeo({
      title: "Membership plans",
      description:
        "Access Labs Family membership: one small monthly price unlocks the read-along edition of every book in the library, with a free plan to start.",
      path: "/club",
      // The questions shown in ClubFaq below, published as FAQPage schema.
      jsonLd: faqJsonLd(faq),
    });
  }, [faq]);

  if (loading || plansLoading || !counts) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <header className="max-w-3xl">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-bold uppercase tracking-wide">
            Membership
          </span>
          <h1 className="mt-4 font-display text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
            Every story, read aloud. One small monthly price.
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Unlimited Read for Me editions of {storiesLine}, plus a new printable every month. We don't
            sell personal data or show ads in our stories. Children do not create accounts; parents
            manage all purchases. We count page views only if you accept the cookie banner.
          </p>
        </header>

        <div className="mt-10">
          <ClubPlans plans={plans} />
        </div>

        <ClubFaq storyCount={stories} />
      </div>
    </PageShell>
  );
}