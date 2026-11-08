import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Palette, ShieldCheck, Apple, ArrowRight } from "lucide-react";

// The differentiator story: Access Labs is the only family library that brings
// read-along stories, safety tools, printables, and weekly meal plans
// together under one roof. No competitor spans all four pillars. This band
// merchandises that bundle high on the homepage.
export default function PillarsBundle({ bookCount = 0, printableCount = 0, safetyCount = 0, menuCount = 0 }) {
  // Fixed order: Stories, Printables, Safety, Nutrition.
  const pillars = [
    {
      Icon: BookOpen,
      title: "Stories",
      blurb: "Original read-along books with word-level narration and parent prompts.",
      stat: bookCount > 0 ? `${bookCount} read-along stories` : "Read-along stories",
      to: "/books",
      cta: "Start reading",
      tint: "bg-primary/10 text-primary",
    },
    {
      Icon: Palette,
      title: "Printables",
      blurb: "Free printables and fillable sheets that pair with the stories your child loves.",
      stat: printableCount > 0 ? `${printableCount} printables` : "Free printables",
      to: "/Catalog/Printables",
      cta: "Get printables",
      tint: "bg-accent/15 text-accent-foreground",
    },
    {
      Icon: ShieldCheck,
      title: "Safety",
      blurb: "Country-aware safety sheets, from body safety to seasonal hazards.",
      stat: safetyCount > 0 ? `${safetyCount} safety sheets` : "Safety sheets",
      to: "/safety-printables",
      cta: "Open the safety corner",
      tint: "bg-coral/10 text-coral",
    },
    {
      Icon: Apple,
      title: "Nutrition",
      blurb: "Age-banded weekly menus with grocery lists and simple recipes.",
      stat: menuCount > 0 ? `${menuCount} age-banded menus` : "Weekly menus",
      to: "/nutrition",
      cta: "See the menus",
      tint: "bg-primary/10 text-primary",
    },
  ];

  return (
    <section className="container-pad mx-auto max-w-pad py-12 md:py-16">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
          One place, four pillars
        </span>
        <h2 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight text-balance">
          The only family library that spans reading, safety, printables, and nutrition
        </h2>
        <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
          Most apps do one thing. Access Labs brings read-along stories, safety tools, printables,
          and weekly meal plans together, so the books your child reads connect to the sheets they
          color and the meals on your table.
        </p>
      </div>

      <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {pillars.map(({ Icon, title, blurb, stat, to, cta, tint }) => (
          <Link
            key={title}
            to={to}
            className="group rounded-2xl bg-card border border-border p-6 soft-shadow flex flex-col hover:-translate-y-1 hover:border-primary/40 transition-all duration-300"
          >
            <span className={`w-11 h-11 rounded-xl ${tint} flex items-center justify-center shrink-0`}>
              <Icon className="w-5 h-5" strokeWidth={2} />
            </span>
            <div className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">{stat}</div>
            <h3 className="mt-1 font-display text-xl font-extrabold text-foreground">{title}</h3>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed flex-1">{blurb}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-accent transition-colors">
              {cta} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}