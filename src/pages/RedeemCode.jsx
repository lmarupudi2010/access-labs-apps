import React, { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, ArrowRight } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import AccessCodeForm from "@/components/reader/AccessCodeForm";
import { useSiteSetting } from "@/hooks/useSiteSetting";

// The page the offer banner points at: anyone can enter a code here, with no
// account and no payment. A new reader's code is checked, they make a free
// account, and the same code is applied for them on the way in.
export default function RedeemCode() {
  const { setting, loading } = useSiteSetting();
  const [unlocked, setUnlocked] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const initialCode = params.get("code") || setting?.bannerCode || "";

  if (loading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Redeem an access code",
        description:
          "Enter your access code for seven days of free reading — no card needed, just a free account.",
        path: "/redeem",
      }}
    >
      <section className="container-pad mx-auto max-w-2xl py-14 md:py-20 text-center">
        <span className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary">
          <KeyRound className="w-8 h-8" strokeWidth={1.6} />
        </span>
        <h1 className="mt-5 text-3xl md:text-4xl font-extrabold text-foreground">Redeem your code</h1>
        <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
          Seven days of every story, free — no card, no subscription. Enter the code you were given.
          If you are new here, make a free account and the code is applied for you automatically.
        </p>

        <AccessCodeForm initialCode={initialCode} onRedeemed={() => setUnlocked(true)} />

        {unlocked && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/books"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Start reading <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/Library"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              Your library
            </Link>
          </div>
        )}

        <p className="mt-10 text-sm text-muted-foreground">
          Codes come from a school, the newsletter or a promotion. One code opens the whole
          collection for its own number of days, and each code works for the number of readers it was
          made for.
        </p>
      </section>
    </PageShell>
  );
}