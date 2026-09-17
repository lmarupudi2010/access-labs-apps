import React, { useRef } from "react";
import { ArrowRight, ArrowLeft, ShieldCheck, BookOpen, Palette } from "lucide-react";
import { Image } from "@/components/ui/image";

const categories = [
  {
    id: "safety",
    label: "Family Safety",
    accent: "sage",
    icon: ShieldCheck,
    blurb:
      "Digital guardrails that protect without intruding — screen-time harmony, safe browsing, and calm controls.",
    items: [
      {
        name: "Guardian Compass",
        kind: "App",
        tagline: "Gentle screen-time guidance",
        desc: "Set calm boundaries with soft reminders, shared family goals, and zero nagging.",
        image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/f1d599642_generated_cccb6f73.jpg",
      },
      {
        name: "Safe Harbor Browser",
        kind: "App",
        tagline: "A walled garden for curious minds",
        desc: "A privacy-first browser that filters the web with transparency parents can audit.",
        image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/f1d599642_generated_cccb6f73.jpg",
      },
    ],
  },
  {
    id: "storytime",
    label: "Storytime",
    accent: "ochre",
    icon: BookOpen,
    blurb:
      "Picture books and chapter tales illustrated by hand — stories with substance, paced for bedtime.",
    items: [
      {
        name: "The Lantern Keeper",
        kind: "Book",
        tagline: "A picture book about quiet courage",
        desc: "Hardcover, 48 pages. A lighthouse keeper learns that small lights matter most.",
        image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/357afbc4c_generated_c04fc2db.jpg",
      },
      {
        name: "Maps for Tiny Explorers",
        kind: "Book",
        tagline: "An atlas of imagined worlds",
        desc: "A fold-out journey through forests of wonder and rivers of curiosity.",
        image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/357afbc4c_generated_c04fc2db.jpg",
      },
    ],
  },
  {
    id: "creative",
    label: "Creative Tools",
    accent: "clay",
    icon: Palette,
    blurb:
      "Open-ended studios for drawing, building, and storytelling — no scores, no ads, just making.",
    items: [
      {
        name: "Paper Atelier",
        kind: "App",
        tagline: "A digital sketchbook that never runs out",
        desc: "Soft brushes, gentle colors, and an infinite scroll of blank pages.",
        image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/888c4f16d_generated_569aed88.jpg",
      },
      {
        name: "Story Loom",
        kind: "App",
        tagline: "Weave tales, one thread at a time",
        desc: "A guided story-builder that scaffolds imagination without writing for you.",
        image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/888c4f16d_generated_569aed88.jpg",
      },
    ],
  },
];

const accentMap = {
  sage: { text: "text-sage", bg: "bg-sage/10", ring: "ring-sage/20", dot: "bg-sage" },
  ochre: { text: "text-ochre", bg: "bg-ochre/15", ring: "ring-ochre/25", dot: "bg-ochre" },
  clay: { text: "text-clay", bg: "bg-clay/10", ring: "ring-clay/20", dot: "bg-clay" },
};

function Card({ item, accent }) {
  const a = accentMap[accent];
  return (
    <article className="group snap-center shrink-0 w-[78vw] sm:w-[52vw] lg:w-[34vw] max-w-[440px]">
      <div className="relative safety-radius-lg overflow-hidden tactile-shadow-soft bg-card">
        <div className="relative h-72 overflow-hidden">
          <Image
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            fittingType="fill"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
          <span
            className={`absolute top-5 left-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ${a.bg} ${a.text} text-xs font-semibold backdrop-blur-sm`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${a.dot}`} />
            {item.kind}
          </span>
        </div>
        <div className="p-7">
          <h3 className="font-display text-2xl font-600 text-ink">{item.name}</h3>
          <p className={`text-sm font-medium ${a.text} mt-1`}>{item.tagline}</p>
          <p className="mt-3 text-base text-ink/65 leading-relaxed">{item.desc}</p>
          <button className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-ink group/btn">
            <span className="border-b border-ink/20 pb-0.5 group-hover/btn:border-ink transition-colors">
              Learn more
            </span>
            <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </article>
  );
}

function Strip({ category }) {
  const scroller = useRef(null);
  const a = accentMap[category.accent];
  const Icon = category.icon;

  const scrollBy = (dir) => {
    if (!scroller.current) return;
    scroller.current.scrollBy({ left: dir * 460, behavior: "smooth" });
  };

  return (
    <div className="py-10">
      <div className="peripheral-pad flex items-end justify-between mb-8">
        <div className="flex items-center gap-4">
          <span className={`w-12 h-12 rounded-2xl ${a.bg} ${a.text} flex items-center justify-center`}>
            <Icon className="w-6 h-6" strokeWidth={1.75} />
          </span>
          <div>
            <div className={`text-xs font-semibold uppercase tracking-widest ${a.text}`}>
              Category
            </div>
            <h3 className="font-display text-3xl md:text-4xl font-700 text-ink leading-tight">
              {category.label}
            </h3>
          </div>
        </div>
        <p className="hidden md:block max-w-sm text-ink/60 text-base">{category.blurb}</p>
        <div className="hidden md:flex items-center gap-2">
          <button
            onClick={() => scrollBy(-1)}
            className="w-10 h-10 rounded-full border border-ink/15 flex items-center justify-center hover:bg-ink hover:text-canvas transition-colors"
            aria-label="Previous"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scrollBy(1)}
            className="w-10 h-10 rounded-full border border-ink/15 flex items-center justify-center hover:bg-ink hover:text-canvas transition-colors"
            aria-label="Next"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div
        ref={scroller}
        className="peripheral-pad flex gap-6 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-4"
      >
        {category.items.map((item) => (
          <Card key={item.name} item={item} accent={category.accent} />
        ))}
        <div className="shrink-0 w-4" />
      </div>
    </div>
  );
}

export default function Catalog() {
  return (
    <section id="collection" className="relative py-24 atmos-warm">
      <div className="peripheral-pad text-center max-w-3xl mx-auto mb-8">
        <div className="text-xs font-semibold uppercase tracking-widest text-clay mb-4">
          The Curated Collection
        </div>
        <h2 className="font-display text-4xl md:text-6xl font-700 text-ink leading-tight text-balance">
          A boutique gallery of curiosities — not a software catalog.
        </h2>
        <p className="mt-6 text-lg text-ink/65">
          Slide through each shelf. Every app and book is made with the same
          promise: substance, safety, and soul.
        </p>
      </div>

      <div className="mt-12">
        {categories.map((c) => (
          <Strip key={c.id} category={c} />
        ))}
      </div>
    </section>
  );
}