import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

// The three steps a family actually takes, under the hero. Each step opens the
// page it names, so the strip is a way in rather than a description.
const STEPS = [
  {
    title: "Pick an age band",
    body: "Choose the ages your child reads at, and the shelf narrows to the books written for them.",
    to: "/books#browse-by-age",
    label: "Browse by age",
  },
  {
    title: "Read along or print",
    body: "Open a story with narration on the page, or print a coloring page or activity sheet.",
    to: "/books",
    label: "Open the library",
  },
  {
    title: "Share a guide with the grown-up",
    body: "Where a guide has been written, the book page carries the questions and talking points.",
    to: "/guides",
    label: "See the guides",
  },
];

export default function HowItWorks({ className = "mt-10" }) {
  return (
    <section className={`container-pad mx-auto max-w-pad ${className}`}>
      <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">How it works</h2>
      <ol className="mt-5 grid gap-4 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="rounded-2xl border border-border bg-card p-5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 font-display text-sm font-extrabold text-primary">
              {index + 1}
            </span>
            <h3 className="mt-3 font-display text-lg font-extrabold leading-snug text-foreground">
              {step.title}
            </h3>
            <p className="mt-1.5 text-sm text-foreground/80">{step.body}</p>
            <Link
              to={step.to}
              className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
            >
              {step.label} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}