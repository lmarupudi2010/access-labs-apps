import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Mail, ShieldCheck, UserCheck, Ban } from "lucide-react";

const PILLARS = [
  {
    Icon: Mail,
    title: "Only your email, with consent",
    body: "The one thing we store about a visitor is a newsletter email address, and only when the consent box was ticked. Unsubscribe at any time.",
  },
  {
    Icon: UserCheck,
    title: "No data about children",
    body: "We never ask for a child's name, age, photo, school or location. The age range you may share is for the grown-up's own filtering and is optional.",
  },
  {
    Icon: Ban,
    title: "No ads and no third-party trackers",
    body: "No advertising networks, no behavioural tracking pixels, no profiling. Nothing on this site follows you to other websites.",
  },
  {
    Icon: ShieldCheck,
    title: "Safety corner is not a tracker",
    body: "Our family safety resources are stories, printables and guides. There is no location tracking and no SOS feature anywhere in our products.",
  },
];

// Who we are + the trust promises + the imprint line, shown on About & Trust.
export default function AboutTrust() {
  return (
    <section className="container-pad mx-auto max-w-pad py-16">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
          About &amp; Trust
        </span>
        <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
          A small studio making calm tools for family life
        </h1>
        <p className="mt-4 text-lg text-foreground/80 leading-relaxed">
          Access Labs Apps publishes children's stories, family safety resources and practical printables.
          Every title is written to be read aloud, checked with parents and teachers, and kept simple on
          purpose — no ads, no tracking, no dark patterns, nothing that turns a bedtime story into a
          marketing funnel.
        </p>
      </div>

      <div className="mt-12 grid sm:grid-cols-2 gap-6">
        {PILLARS.map(({ Icon, title, body }) => (
          <div key={title} className="rounded-2xl bg-card border border-border p-6 soft-shadow">
            <span className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Icon className="w-5 h-5" strokeWidth={2} />
            </span>
            <h2 className="mt-4 text-lg font-bold text-foreground">{title}</h2>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-3xl bg-secondary/50 border border-border p-8 flex flex-col md:flex-row md:items-center gap-6">
        <div className="flex-1">
          <h2 className="text-2xl font-extrabold text-foreground">Read the privacy policy</h2>
          <p className="mt-2 text-muted-foreground">
            The full detail, in plain language — what we collect, what we never collect, and how to have your
            data removed.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/privacy"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 transition-colors"
          >
            Privacy policy
          </Link>
          <Link
            to="/Contact"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-card border border-border font-semibold hover:border-primary/40 transition-colors"
          >
            Contact us
          </Link>
        </div>
      </div>

      <p className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <BookOpen className="w-4 h-4" /> Published by Access Labs Apps · United States and globally
      </p>
    </section>
  );
}