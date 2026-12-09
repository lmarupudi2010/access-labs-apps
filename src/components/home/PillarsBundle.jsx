import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Palette, ShieldCheck, Apple, ArrowRight } from "lucide-react";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import { showCount } from "@/lib/catalogCounts";

// Four short doors into the site, each carrying the live figure the catalogue
// holds for it. No number is typed in here: every count comes from the one
// counts hook the rest of the site reads, and a count that has not loaded yet
// simply reads as words rather than as a false zero.
export default function PillarsBundle() {
  const { counts } = useCatalogCounts();

  const withCount = (n, singular, plural) =>
    n ? `${showCount(n)} ${n === 1 ? singular : plural}` : plural;

  const pillars = [
    {
      Icon: BookOpen,
      title: "Stories",
      line: withCount(counts?.stories, "illustrated story", "illustrated stories"),
      to: "/books",
      cta: "Browse",
      tint: "bg-primary/10 text-primary",
    },
    {
      Icon: Palette,
      title: "Printables",
      line: withCount(counts?.printables, "free printable", "free printables"),
      to: "/free-unpaid-printables",
      cta: "Print",
      tint: "bg-accent/15 text-accent-foreground",
    },
    {
      Icon: ShieldCheck,
      title: "Safety",
      line: withCount(counts?.safetySheets, "safety sheet", "safety sheets"),
      to: "/safety-printables",
      cta: "Open",
      tint: "bg-coral/10 text-coral",
    },
    {
      Icon: Apple,
      title: "Nutrition",
      line: "Age-banded menus and guides",
      to: "/nutrition",
      cta: "See the menus",
      tint: "bg-primary/10 text-primary",
    },
  ];

  return (
    <section className="container-pad mx-auto max-w-pad py-10 md:py-14">
      <h2 className="max-w-2xl font-display text-2xl font-extrabold leading-tight text-foreground text-balance md:text-3xl">
        Four things that work together
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        The stories your child reads, the sheets they colour, the safety tools you keep on the
        fridge and the week&rsquo;s menus, in one place.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {pillars.map(({ Icon, title, line, to, cta, tint }) => (
          <Link
            key={title}
            to={to}
            className="group flex flex-col rounded-2xl border border-border bg-card p-4 soft-shadow transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 sm:p-5"
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tint}`}>
              <Icon className="h-5 w-5" strokeWidth={2} />
            </span>
            <h3 className="mt-3 font-display text-lg font-extrabold text-foreground">{title}</h3>
            <p className="mt-1 flex-1 text-sm text-muted-foreground">{line}</p>
            <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors group-hover:text-accent">
              {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}