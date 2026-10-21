import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import useGumroadOverlay from "@/hooks/useGumroadOverlay";
import ClubPlans from "@/components/club/ClubPlans";
import ClubFaq from "@/components/club/ClubFaq";
import ClubKeyEntry from "@/components/club/ClubKeyEntry";
import usePlans from "@/hooks/usePlans";
import useClubMembership from "@/hooks/useClubMembership";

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
  const { user } = useAuth();
  const { plans, loading: plansLoading } = usePlans();
  const { isActive, checking, verify } = useClubMembership();
  // Every dollar plan button is a real Gumroad link; this keeps the overlay in step with them.
  useGumroadOverlay(
    plans.flatMap((plan) =>
      plan.terms.filter((term) => term.provider === "gumroad" && term.url).map((term) => term.url)
    )
  );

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

        <div className="mt-10 max-w-xl">
          <ClubKeyEntry
            isSignedIn={!!user}
            isActive={isActive}
            checking={checking}
            verify={verify}
          />
        </div>

        <ClubFaq />
      </div>
    </PageShell>
  );
}