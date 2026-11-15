import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Check, ArrowRight, BookOpen } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import AccessCodeForm from "@/components/reader/AccessCodeForm";
import { useSiteSetting } from "@/hooks/useSiteSetting";

// The page the promo banner points at: a new visitor enters their code here and
// the library opens straight away — no card, no plan. A brand-new reader's code
// is checked first, kept while they make a free account, then applied for them.
const STEPS = [
  {
    title: "Type your code",
    body: "Codes mix letters and numbers. Paste it exactly as you received it — the box ignores spaces around it.",
  },
  {
    title: "New here? Make a free account",
    body: "Your code is held while you sign up and applied the moment you're in, so you never enter it twice.",
  },
  {
    title: "Read straight away",
    body: "Every story opens right away, with narration and word-by-word highlighting for young readers.",
  },
];

export default function RedeemCode() {
  const { setting, loading } = useSiteSetting();
  const [unlocked, setUnlocked] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const initialCode = params.get("code") || setting?.bannerCode || "";
  const bannerWords = setting?.bannerText || "Seven days of every story, free — no card needed.";

  if (loading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Redeem your access code",
        description:
          "Enter your access code to open the whole library straight away — read-along narration included, no card needed.",
        path: "/redeem",
      }}
    >
      {/* Hero, in the same teal as the site-wide promo strip. */}
      <section className="bg-primary text-primary-foreground">
        <div className="container-pad mx-auto max-w-pad py-14 md:py-20 grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/20 px-3.5 py-1.5 text-sm font-bold text-accent">
              <Sparkles className="w-4 h-4" /> Access code
            </span>
            <h1 className="mt-5 text-4xl md:text-5xl font-extrabold leading-tight text-balance">
              Unlock the library with your code
            </h1>
            <p className="mt-4 text-lg text-primary-foreground/85 max-w-xl">{bannerWords}</p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-primary-foreground/85">
              {["No card needed", "One code, whole library", "Instant access"].map((point) => (
                <li key={point} className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-accent" /> {point}
                </li>
              ))}
            </ul>
          </div>

          <AccessCodeForm
            initialCode={initialCode}
            autoFocus
            onRedeemed={() => setUnlocked(true)}
            title="Enter your access code"
            helper="Paste the code you were given. It opens every story for the number of days your code carries."
          />
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad py-14 md:py-20">
        {unlocked && (
          <div className="mb-10 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-5">
            <p className="font-bold text-foreground">Your library is open.</p>
            <Link
              to="/books"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Start reading <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/Library"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-card border border-border text-sm font-semibold hover:border-primary/40 transition-colors"
            >
              Your library
            </Link>
          </div>
        )}

        <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">How a code works</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="rounded-2xl border border-border bg-card p-6 soft-shadow">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-accent text-accent-foreground font-extrabold">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-bold text-foreground">{step.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-border bg-muted/50 p-6 md:p-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-foreground">No code yet?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Codes come from your school, the newsletter or a promotion. You can also read our free
              stories right now.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/books"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-card border border-border text-sm font-semibold hover:border-primary/40 transition-colors"
            >
              <BookOpen className="w-4 h-4" /> Free books
            </Link>
            <Link
              to="/membership"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              See membership plans <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}