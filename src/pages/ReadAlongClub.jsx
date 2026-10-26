import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ClubPlans from "@/components/club/ClubPlans";
import ClubFaq from "@/components/club/ClubFaq";
import usePlans from "@/hooks/usePlans";

// The Read-Along Club: every story read aloud for one small monthly price.
export default function ReadAlongClub() {
  React.useEffect(() => {
    applySeo({
      title: "Read-Along Club membership",
      description:
        "Monthly, six-month or yearly: one membership unlocks the read-along edition of every book in the library.",
      path: "/club",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  const { plans, loading: plansLoading } = usePlans();

  if (loading || plansLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <header className="max-w-3xl">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-bold uppercase tracking-wide">
            Read-Along Club
          </span>
          <h1 className="mt-4 font-display text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
            Every story, read aloud. One small monthly price.
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Unlimited Read for Me editions of 120+ original stories, plus a new printable every
            month. No ads. No child data collected.
          </p>
        </header>

        <div className="mt-10">
          <ClubPlans plans={plans} />
        </div>

        <ClubFaq />
      </div>
    </PageShell>
  );
}