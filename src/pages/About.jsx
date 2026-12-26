import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchCatalogCounts, showCount } from "@/lib/catalogCounts";
import { Heart, ShieldCheck, Leaf, Sparkles } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import AuthorSection from "@/components/home/AuthorSection";
import { applySeo } from "@/lib/seo";

// About & Trust — who we are, what we will and won't do with your data, and the
// physical-book imprint line.
const TRUST_POINTS = [
  {
    Icon: Heart,
    title: "Made for families first",
    body: "We publish picture books, printables and family-safety tools for real bedtime routines — not for engagement metrics.",
  },
  {
    Icon: ShieldCheck,
    title: "What we collect",
    body: "Your email address when you sign up or create an account, a record of what you buy, and any message you choose to send us. A child reading profile holds only a nickname, an avatar and an age band a parent chooses, and this site never asks for your location.",
  },
  {
    Icon: Leaf,
    title: "What we never do",
    body: "We don't sell personal data or show ads in our stories. Children do not create accounts; parents manage all purchases. We count page views only with your permission, and you can decline.",
  },
  {
    Icon: Sparkles,
    title: "No ad networks, no profiling",
    body: "No advertising networks, no behavioural profiling, and no third-party analytics scripts. The one analytics tool the site loads is built into the platform that hosts it, and it records nothing until you press Accept.",
  },
];

const IMPRINT = "Published by Access Labs Apps · United States and globally";

export default function About() {
  const { setting, loading } = useSiteSetting();
  // Live totals, so the page never quotes a number the catalogue cannot back.
  const [totals, setTotals] = useState(null);
  useEffect(() => {
    fetchCatalogCounts().then(setTotals).catch(() => {});
  }, []);
  React.useEffect(() => {
    applySeo({
      title: "About & Trust",
      description:
        "Who we are, what we collect from parents and teachers, how we handle data, and our print imprint — Access Labs Apps.",
      path: "/about",
    });
  }, []);
  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <header className="max-w-3xl">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
            About &amp; Trust
          </span>
          <h1 className="mt-4 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight">
            A small studio making calm tools for growing families
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Access Labs Apps publishes children's picture books, free printables and family-safety
            resources. Every story is written to be read aloud, printed to be held, and built so a
            parent can trust what happens on the page — and behind it.
          </p>
        </header>

        <section className="mt-14 grid sm:grid-cols-2 gap-6">
          {TRUST_POINTS.map(({ Icon, title, body }) => (
            <div key={title} className="rounded-2xl bg-card border border-border soft-shadow p-6">
              <span className="w-11 h-11 rounded-xl bg-coral/10 text-coral flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={2} />
              </span>
              <h2 className="mt-4 font-display text-xl font-bold text-foreground">{title}</h2>
              <p className="mt-2 text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>

        <section className="mt-14 rounded-3xl bg-card border border-border p-6 md:p-10">
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            How we make our books
          </h2>
          <p className="mt-4 text-lg text-foreground/80 max-w-3xl">
            We use AI tools to help develop ideas, write the stories and create the pictures. Our
            author directs each book, and people read and check it before it is published.
          </p>
          <h2 className="mt-8 font-display text-2xl md:text-3xl font-extrabold text-foreground">
            How we check our books
          </h2>
          <p className="mt-4 text-lg text-foreground/80 max-w-3xl">
            Every book goes through four checks before we publish it.
          </p>
          <ol className="mt-4 list-decimal space-y-2 pl-6 text-lg text-foreground/80 max-w-3xl">
            <li>The author reads the whole book.</li>
            <li>Separate proofreaders read it too.</li>
            <li>Software, including AI tools, looks for errors, broken links, unsuitable words and anything that does not fit the age group.</li>
            <li>About 10 people read an early copy before the book is released.</li>
          </ol>
          <p className="mt-4 text-lg text-foreground/80 max-w-3xl">
            If you find a mistake we missed, write to contact@accesslabsapps.com and we will fix it.
            Parent reviews appear on the home page only after a real review is approved.
          </p>
        </section>

        <section className="mt-14 rounded-3xl bg-secondary/50 border border-border p-6 md:p-10">
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            Our data promise in one line
          </h2>
          <p className="mt-4 text-lg text-foreground/80 max-w-3xl">
            We don't sell personal data or show ads in our stories. Children do not create accounts;
            parents manage all purchases. We count page views only with your permission. Read the full{" "}
            <Link to="/privacy" className="text-primary font-semibold underline">
              privacy policy
            </Link>
            .
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 transition-colors"
            >
              Contact us
            </Link>
            <Link
              to="/books"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-card border border-border font-semibold text-foreground hover:border-primary/40 transition-colors"
            >
              Browse the library
            </Link>
          </div>
        </section>

        {totals && (
          <section className="mt-14 grid grid-cols-2 md:grid-cols-3 gap-4">
            {/* Every figure comes from the one shared count module; a count that
                has not loaded yet renders nothing rather than a zero. */}
            {[
              { value: showCount(totals.stories), label: "Stories" },
              {
                value: showCount(totals.digitalProducts),
                label: "Digital products",
              },
              { value: showCount(totals.illustratedPages), label: "Illustrated story pages" },
            ]
              .filter((stat) => stat.value)
              .map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-card border border-border p-6 text-center">
                  <div className="font-display text-3xl font-extrabold text-foreground">{stat.value}</div>
                  <div className="mt-1 text-sm text-muted-foreground">{stat.label}</div>
                  {stat.note && (
                    <div className="mt-1 text-xs text-muted-foreground/80">{stat.note}</div>
                  )}
                </div>
              ))}
          </section>
        )}

        <section className="mt-14">
          <h2 className="font-display text-2xl font-extrabold text-foreground">Print editions</h2>
          <p className="mt-3 text-muted-foreground max-w-2xl">
            A paperback or hardcover price is shown on a book page when that edition has a store link. A Read for Me edition is on the titles that have one.
          </p>
          <p className="mt-5 inline-block rounded-xl bg-card border border-border px-5 py-3 font-semibold text-foreground">
            {IMPRINT}
          </p>
        </section>

        <div className="mt-14">
          <AuthorSection setting={setting} />
        </div>
      </div>
    </PageShell>
  );
}