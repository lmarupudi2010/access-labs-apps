import React from "react";
import { Link } from "react-router-dom";
import { Gift, RotateCcw } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import usePlans from "@/hooks/usePlans";
import MembershipPlans from "@/components/membership/MembershipPlans";
import GiftMembershipCard from "@/components/membership/GiftMembershipCard";
import LoadError from "@/components/shared/LoadError";
import PlanComparison from "@/components/membership/PlanComparison";
import MembershipFaq, { MEMBERSHIP_FAQ } from "@/components/membership/MembershipFaq";
import FreeAccessCodeNote from "@/components/membership/FreeAccessCodeNote";
import PlanComparisonTable from "@/components/membership/PlanComparisonTable";
import FreeWeekButton from "@/components/membership/FreeWeekButton";
import TestimonialsSection from "@/components/reviews/TestimonialsSection";
import { applySeo, breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";

// The one sentence the site uses about cancelling, everywhere it is mentioned.
export const CANCEL_SENTENCE =
  "Cancel any time from your account page; access continues to the end of the period you paid for.";

// The one membership page: the free plan and every paid tier the Plans entity
// holds, side by side. Every price is read from its own record, so the page can
// never quote a number the checkout will not charge.
export default function Membership() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { plans, loading: plansLoading, error: plansError, retry: retryPlans } = usePlans();

  const reader =
    plans.find((p) => /^reader$/i.test(p.name)) ||
    plans.find((p) => !p.isFree && !p.isSchool && p.monthly) ||
    null;
  const family = plans.find((p) => /family plus/i.test(p.name)) || null;
  const trialDays = Number(reader?.trialDays) || 0;
  // The tiers this page sells: Free, Reader and Family Plus. A classroom
  // licence is a school purchase, priced and opened from the teachers page.
  const sellablePlans = plans.filter((p) => !p.isSchool);

  React.useEffect(() => {
    const priced = [reader, family]
      .filter(Boolean)
      .map((p) => {
        const term = p.monthly || p.yearly;
        return term ? `${p.name} ${term.label}${term.cadence}` : p.name;
      })
      .join(", ");
    applySeo({
      title: "Membership plans and prices",
      description: `Free read-alongs forever, or a paid plan: ${priced}. ${CANCEL_SENTENCE}`,
      path: "/membership",
      jsonLd: [
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Membership", path: "/membership" },
        ]),
        faqJsonLd(MEMBERSHIP_FAQ),
      ],
    });
  }, [reader, family]);

  if (settingLoading || plansLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <section className="rounded-3xl border border-border bg-secondary/40 p-6 md:p-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent-foreground">
            <Gift className="h-3.5 w-3.5" /> Membership
          </span>
          <h1 className="mt-4 max-w-2xl font-display text-3xl font-extrabold leading-tight text-foreground md:text-5xl">
            Membership plans
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-foreground/80">
            Free read-alongs forever, or a paid plan for the whole library. Free books stay free for
            everyone, member or not. {CANCEL_SENTENCE}
          </p>
          <div className="mt-6">
            <FreeWeekButton tone="light" />
          </div>
        </section>

        {plansError ? (
          <div className="mt-10">
            <LoadError noun="membership plans" onRetry={retryPlans} />
          </div>
        ) : sellablePlans.length ? (
          <MembershipPlans plans={sellablePlans} />
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-muted-foreground">
            The plans are being prepared — please check back shortly.
          </div>
        )}

        {/* A membership can be bought for someone else: one term, paid once, and
            it lands on their account only after the payment clears. */}
        <GiftMembershipCard plans={sellablePlans} />

        <FreeAccessCodeNote setting={setting} />

        <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          Anything you bought on its own stays yours for good, with or without a membership.
        </p>

        <PlanComparison plan={reader} trialDays={trialDays} />

        {/* Free, Reader and Family Plus side by side, every figure from the
            plan records themselves. */}
        <PlanComparisonTable plans={sellablePlans} />

        {/* Real quotes only: hidden until three are approved. */}
        <TestimonialsSection className="px-0" />

        <MembershipFaq />

        <div className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link to="/books" className="text-primary hover:underline">Browse the library</Link>
          <Link to="/account" className="text-primary hover:underline">Manage my membership</Link>
          <Link to="/refund" className="text-primary hover:underline">Refund policy</Link>
        </div>
      </div>
    </PageShell>
  );
}