import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, CalendarPlus, Gift, Printer, RotateCcw, Tag, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PlanChooser from "@/components/membership/PlanChooser";
import PlanComparison from "@/components/membership/PlanComparison";
import MembershipFaq, { MEMBERSHIP_FAQ } from "@/components/membership/MembershipFaq";
import { applySeo, breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";

const INCLUDED = [
  { icon: BookOpen, title: "Unlimited read-alongs", text: "Every read-along in the library, with narration, while you are a member." },
  { icon: Printer, title: "Every printable", text: "The whole printable collection, not just the weekly free sheet." },
  { icon: CalendarPlus, title: "New books each month", text: "New titles join the library as they publish — nothing extra to buy." },
  { icon: Tag, title: "20% off paid bundles", text: "The member price on paid downloads." },
];

// The one family membership: two terms, one free trial, sold through the app's
// existing Base44 Payments checkout. Prices and the trial length are read from
// the plan record, so the page can never quote a number checkout won't charge.
export default function Membership() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await base44.entities.Plans.list("sort_order", 50).catch(() => []);
      // A retired tier keeps its record but is never sold from this page.
      const active = (rows || []).filter((p) => p.is_active !== false);
      const family =
        active.find((p) => /access labs family/i.test(String(p.name || ""))) ||
        active.find((p) => Number(p.monthly_usd) > 0 && Number(p.yearly_usd) > 0) ||
        null;
      if (cancelled) return;
      setPlan(family);
      setLoading(false);

      const me = await base44.auth.me().catch(() => null);
      if (!cancelled) setIsAdmin(me?.role === "admin");
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const trialDays = Math.max(0, Math.floor(Number(plan?.trial_days) || 0));

  useEffect(() => {
    applySeo({
      title: plan ? `${plan.name} membership` : "Family membership",
      description: plan
        ? `${plan.name}: every read-along and every printable, new books each month, for $${Number(
            plan.monthly_usd
          ).toFixed(2)} a month or $${Number(plan.yearly_usd).toFixed(2)} a year.${
            trialDays > 0 ? ` ${trialDays}-day free trial.` : ""
          }`
        : "One family membership for every read-along and printable.",
      path: "/membership",
      jsonLd: [
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Membership", path: "/membership" },
        ]),
        faqJsonLd(MEMBERSHIP_FAQ),
      ],
    });
  }, [plan, trialDays]);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <section className="rounded-3xl border border-border bg-secondary/40 p-6 md:p-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent-foreground">
            <Gift className="h-3.5 w-3.5" /> One membership for the whole family
          </span>
          <h1 className="mt-4 max-w-2xl font-display text-3xl font-extrabold leading-tight text-foreground md:text-5xl">
            {plan?.name || "Access Labs Family"}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-foreground/80">
            Every read-along, every printable and every new book, for one monthly or yearly price.
            {trialDays > 0 ? ` Start with ${trialDays} days free — cancel before the trial ends and you are not charged.` : ""}
          </p>

          {plan ? (
            <div className="mt-8">
              <PlanChooser plan={plan} />
              <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                <Check className="h-4 w-4 text-primary" />
                Free books stay free for everyone, member or not.
              </p>
            </div>
          ) : isAdmin ? (
            <div className="mt-8 rounded-2xl border border-accent/40 bg-accent/10 p-5 text-sm">
              <p className="font-bold text-foreground">TO CONFIRM: no membership plan record yet</p>
              <p className="mt-1 text-muted-foreground">
                The page needs one Plans record named “Access Labs Family” with its monthly and
                yearly prices and trial length. Until it exists no one can join from here.
              </p>
            </div>
          ) : null}
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
            What&rsquo;s included
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {INCLUDED.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-bold text-foreground">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 flex items-start gap-2 text-sm text-muted-foreground">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Anything you bought on its own stays yours for good, with or without a membership.
          </p>
        </section>

        {plan ? <PlanComparison plan={plan} trialDays={trialDays} /> : null}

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