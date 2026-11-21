import React from "react";

// The blurb, set like a page of the book, with the line that sells it pulled
// out. The blurb is the book record's own description — nothing is added to it.
const CHARACTERS = [
  {
    name: "Elena Maren",
    role: "The architect",
    line: "She has spent her life drawing blueprints for other people's dreams.",
  },
  {
    name: "Julian Ashford",
    role: "The CEO",
    line: "Brooding and exacting — and he wants her designs.",
  },
  {
    name: "Elias Ashford",
    role: "The brother",
    line: "Idealistic and open, and he wants her trust.",
  },
  {
    name: "Clara",
    role: "The best friend",
    line: "Fake-engaged to Julian, and it is starting to feel far too real.",
  },
];

function toParagraphs(text) {
  const sentences = String(text || "")
    .split(". ")
    .map((s, i, all) => (i < all.length - 1 ? `${s}.` : s))
    .filter((s) => s.trim());
  if (sentences.length < 3) return [String(text || "").trim()].filter(Boolean);
  const half = Math.ceil(sentences.length / 2);
  return [sentences.slice(0, half).join(" "), sentences.slice(half).join(" ")];
}

export default function TideStory({ book }) {
  const paragraphs = toParagraphs(book.description);

  return (
    <section className="border-b border-border">
      <div className="container-pad mx-auto max-w-pad py-16 md:py-24">
        <div className="grid gap-10 lg:grid-cols-[14rem_1fr] lg:gap-16">
          <div>
            <p className="font-body text-[11px] font-bold uppercase tracking-[0.3em] text-coral">
              The story
            </p>
            <h2 className="mt-4 font-book text-3xl leading-tight tracking-[-0.01em] text-foreground">
              One borrowed dress. Two partners.
            </h2>
          </div>

          <div className="max-w-2xl">
            {paragraphs.map((p, i) => (
              <p key={i} className="mb-5 font-serif text-[17px] leading-[1.85] text-foreground/80 last:mb-0">
                {p}
              </p>
            ))}
            <blockquote className="mt-10 border-l-2 border-coral pl-6">
              <p className="font-book text-2xl leading-snug text-primary">
                Three hearts with everything to lose.
              </p>
            </blockquote>
          </div>
        </div>

        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {CHARACTERS.map((c) => (
            <div key={c.name} className="bg-card p-6">
              <p className="font-book text-xl text-foreground">{c.name}</p>
              <p className="mt-1 font-body text-[11px] font-bold uppercase tracking-[0.18em] text-coral">
                {c.role}
              </p>
              <p className="mt-3 font-serif text-[15px] leading-relaxed text-foreground/70">
                {c.line}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}