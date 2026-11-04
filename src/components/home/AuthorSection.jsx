import React from "react";
import { Link } from "react-router-dom";
import { Heart, Users, Sparkles, ArrowRight } from "lucide-react";
import { hasText, parseFeatures } from "@/lib/homeUtils";
import AuthorCard from "@/components/home/AuthorCard";

const ICONS = [Heart, Users, Sparkles];

// The section's existing author portrait, used for Namu's card.
const AUTHOR_PORTRAIT_URL =
  "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/673b5984f_IMG_3532.jpeg";

const AUTHOR_SUBTITLE = "Children's Literature Author";

// Two separate author entries — never merged into one name or paragraph.
const AUTHORS = [
  {
    photoUrl: AUTHOR_PORTRAIT_URL,
    name: "Namu Marupudi",
    description:
      "Namu Marupudi is dedicated to creating children's literature that nurtures emotional intelligence, social awareness, and character development. With a growing collection of age-appropriate books in publication, Namu's work helps children navigate complex emotions and social situations through relatable characters and meaningful narratives.",
  },
  {
    initials: "RM",
    name: "Rao Marupudi",
    description:
      "Rao Marupudi writes the Amazing Me value stories by age, from Amazing Little Me for three-year-olds through Twelve: Ready for Anything for age twelve, together with the Twelve: Ready for Anything collection for ages 10 to 13 and the printable colouring and activity workbooks. Each book is built around one value, so a child can finish a story and talk about it with a parent or teacher.",
  },
];

export default function AuthorSection({ setting }) {
  const s = setting || {};
  const features = parseFeatures(s.authorFeatures);

  return (
    <section id="author" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance">
        Meet the Authors
      </h2>

      <div className="mt-10 grid md:grid-cols-2 gap-8 lg:gap-10 items-stretch">
        {AUTHORS.map((author) => (
          <AuthorCard
            key={author.name}
            photoUrl={author.photoUrl}
            initials={author.initials}
            name={author.name}
            subtitle={AUTHOR_SUBTITLE}
            description={author.description}
          />
        ))}
      </div>

      {features.length > 0 && (
        <div className="mt-10 max-w-3xl space-y-4">
          {features.map((f, i) => {
            const Icon = ICONS[i % ICONS.length];
            return (
              <div key={i} className="flex items-start gap-4">
                <span className="w-11 h-11 rounded-xl bg-accent/15 text-accent-foreground flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" strokeWidth={2} />
                </span>
                <div>
                  <div className="font-bold text-foreground">{f.title}</div>
                  {hasText(f.desc) && <div className="text-sm text-muted-foreground mt-0.5">{f.desc}</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Link
        to="/Catalog/Books"
        className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
      >
        Browse Books
        <ArrowRight className="w-4 h-4" />
      </Link>
    </section>
  );
}