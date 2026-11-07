import React from "react";
import { Link } from "react-router-dom";
import { Printer, Download, Ruler, Paperclip, ChevronRight } from "lucide-react";

const STEPS = [
  {
    Icon: Download,
    title: "Pick what to print, then download",
    text: "In the contact list builder, choose a fridge sheet or a bag card and your paper size, then press Download PDF. The file opens in your browser's PDF viewer.",
  },
  {
    Icon: Ruler,
    title: "Match the paper you actually have",
    text: "A4 is standard in most of the world; US Letter is standard in the US and Canada. Pick the same size in the builder as the paper in your tray, or the sheet will be scaled down.",
  },
  {
    Icon: Printer,
    title: "Print at 100%, not \u201cfit to page\u201d",
    text: "In the print dialog set Scaling to 100% or Actual size, and turn off \u201cfit to printable area\u201d. Choose default margins, plain white paper and the black & white option if you want to save ink.",
  },
  {
    Icon: Paperclip,
    title: "Make it stay put",
    text: "Print the fridge sheet on plain paper and tape it at eye level, or laminate it. Cut the bag cards along the faint crop lines, fold, and slip one into a school bag or wallet.",
  },
];

// A short, practical printing guide for the emergency contact sheets — nothing
// is stored or changed here, it only tells a family which dialog settings keep
// the sheet at its intended size on standard printer paper.
export default function HowToPrintSection() {
  return (
    <section className="mt-16">
      <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
        How to print your emergency contact list
      </h2>
      <p className="mt-2 text-muted-foreground max-w-2xl">
        Four quick steps and it comes out the right size, crisp on standard printer paper.
      </p>

      <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="rounded-2xl border border-border bg-card p-5 soft-shadow h-full"
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary shrink-0">
                <step.Icon className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Step {index + 1}
              </span>
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-foreground leading-snug">
              {step.title}
            </h3>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{step.text}</p>
          </li>
        ))}
      </ol>

      <p className="mt-5 text-sm text-muted-foreground">
        Printing a bag card? Print it on thicker paper (around 160 gsm) so it survives a school bag,
        and use the colour option on the first copy so the numbers are easy to read in a hurry.
      </p>

      <div className="mt-5">
        <Link
          to="/emergency-contacts"
          className="inline-flex items-center gap-1.5 text-primary font-semibold"
        >
          Open the contact list builder <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}