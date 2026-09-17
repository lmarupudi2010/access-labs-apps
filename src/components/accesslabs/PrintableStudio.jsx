import React, { useState } from "react";
import { Printer, Download, Check } from "lucide-react";

const printables = [
  { title: "Forest Friends Coloring Set", type: "Coloring", pages: 6, tone: "ochre" },
  { title: "Bedtime Breathing Cards", type: "Activity", pages: 4, tone: "sage" },
  { title: "Feelings Wheel Poster", type: "Poster", pages: 1, tone: "clay" },
  { title: "Tiny Explorer Map Pack", type: "Printable", pages: 3, tone: "sage" },
  { title: "Gratitude Jar Labels", type: "Activity", pages: 2, tone: "ochre" },
  { title: "Calm-Down Corner Kit", type: "Kit", pages: 8, tone: "clay" },
];

const toneMap = {
  ochre: { bg: "bg-ochre/15", text: "text-ochre", bar: "bg-ochre" },
  sage: { bg: "bg-sage/15", text: "text-sage", bar: "bg-sage" },
  clay: { bg: "bg-clay/15", text: "text-clay", bar: "bg-clay" },
};

function PaperMockup({ item, index }) {
  const [printed, setPrinted] = useState(false);
  const t = toneMap[item.tone];

  return (
    <article className="group relative">
      {/* paper mockup */}
      <div className="relative safety-radius bg-card tactile-shadow-soft overflow-hidden">
        <div className="relative h-64 flex items-center justify-center bg-gradient-to-br from-canvas to-muted/40">
          {/* faux paper sheet */}
          <div className="relative w-3/4 h-4/5 bg-canvas rounded-lg shadow-lg rotate-[-2deg] group-hover:rotate-0 transition-transform duration-500 border border-ink/5">
            <div className={`absolute top-4 left-4 right-4 h-2 rounded-full ${t.bar}/30`} />
            <div className="absolute top-9 left-4 right-8 space-y-1.5">
              <div className="h-1.5 rounded-full bg-ink/10" />
              <div className="h-1.5 rounded-full bg-ink/10 w-4/5" />
              <div className="h-1.5 rounded-full bg-ink/10 w-3/5" />
            </div>
            <div className="absolute bottom-5 left-5 right-5 grid grid-cols-3 gap-1.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={`aspect-square rounded ${t.bg}/40`} />
              ))}
            </div>
          </div>
          <span
            className={`absolute top-5 right-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ${t.bg} ${t.text} text-xs font-semibold`}
          >
            {item.type}
          </span>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-600 text-ink">{item.title}</h3>
            <span className="text-xs font-medium text-ink/50">{item.pages} pages</span>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              onClick={() => setPrinted(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-clay text-canvas text-sm font-semibold hover:bg-ink transition-colors duration-300"
            >
              {printed ? <Check className="w-4 h-4" /> : <Printer className="w-4 h-4" />}
              {printed ? "Sent to printer" : "One-Click Print"}
            </button>
            <button
              className="w-11 h-11 rounded-full border border-ink/15 flex items-center justify-center hover:bg-ink hover:text-canvas transition-colors"
              aria-label="Download PDF"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function PrintableStudio() {
  return (
    <section id="printables" className="relative py-28 atmos-cool">
      <div className="peripheral-pad">
        <div className="grid lg:grid-cols-12 gap-10 items-end mb-14">
          <div className="lg:col-span-7">
            <div className="text-xs font-semibold uppercase tracking-widest text-ochre mb-4">
              The Printable Studio
            </div>
            <h2 className="font-display text-4xl md:text-6xl font-700 text-ink leading-tight text-balance">
              Free resources, printed on your home printer.
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-lg text-ink/65">
              No paywalls, no sign-up walls. Every sheet is a paper mockup of the
              real thing — tap once and it's on its way to your printer.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {printables.map((p, i) => (
            <PaperMockup key={p.title} item={p} index={i} />
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3 text-sm text-ink/55">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-ink/10">
            <Printer className="w-4 h-4 text-sage" /> New sheets every month
          </span>
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-ink/10">
            <Check className="w-4 h-4 text-sage" /> Always ad-free
          </span>
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-ink/10">
            <Check className="w-4 h-4 text-sage" /> Designed by educators
          </span>
        </div>
      </div>
    </section>
  );
}