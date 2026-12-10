import React from "react";
import { Link } from "react-router-dom";
import { Heart, Users, Sparkles, ArrowRight } from "lucide-react";
import { hasText, parseFeatures } from "@/lib/homeUtils";
import { AUTHORS } from "@/lib/authors";
import AuthorCard from "@/components/home/AuthorCard";

const ICONS = [Heart, Users, Sparkles];

// One entry per author, in a fixed order. Each card links to that author's own
// profile page — never to the other author's.
const AUTHOR_LIST = [AUTHORS["Namu Marupudi"], AUTHORS["Rao Marupudi"]];

export default function AuthorSection({ setting }) {
  const s = setting || {};
  const features = parseFeatures(s.authorFeatures);

  return (
    <section id="author" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance">
        Meet the Authors
      </h2>

      <div className="mt-10 grid md:grid-cols-2 gap-8 lg:gap-10 items-stretch">
        {AUTHOR_LIST.map((author) => (
          <Link
            key={author.name}
            to={author.href}
            className="group block rounded-3xl transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
          >
            <AuthorCard
              photoUrl={author.photoUrl}
              initials={author.initials}
              name={author.name}
              subtitle={author.role}
              description={author.blurb}
            />
            <span className="sr-only">Read {author.name}'s profile</span>
          </Link>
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

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link
          to="/books"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
        >
          Browse Books
          <ArrowRight className="w-4 h-4" />
        </Link>
        {/* The newest posts sit under the shelves; this is the way to the rest. */}
        <Link
          to="/blogs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          Read the blog
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}