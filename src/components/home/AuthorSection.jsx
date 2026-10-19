import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Users, Sparkles, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { hasText, parseFeatures } from "@/lib/homeUtils";

const AUTHOR_PORTRAIT_URL =
  "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/673b5984f_IMG_3532.jpeg";

const ICONS = [Heart, Users, Sparkles];

export default function AuthorSection({ setting }) {
  const s = setting || {};
  const features = parseFeatures(s.authorFeatures);
  const [booksCount, setBooksCount] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .count({ isPublished: true })
      .then((n) => { if (!cancelled) setBooksCount(n); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <section id="author" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        {/* Left: portrait card */}
        <div className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground">
          <div className="flex flex-col items-center text-center">
            <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-accent/40 mb-5 soft-shadow">
              <Image
                src={AUTHOR_PORTRAIT_URL}
                alt={hasText(s.authorName) ? s.authorName : "Author portrait"}
                fittingType="fill"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-2xl font-extrabold">
              {hasText(s.authorName) ? s.authorName : <span className="opacity-50">—</span>}
            </div>
            <div className="text-primary-foreground/80 mt-1">
              {hasText(s.authorRole) ? s.authorRole : <span className="opacity-40">—</span>}
            </div>

            <div className="grid grid-cols-2 gap-4 w-full mt-8">
              <div className="rounded-2xl bg-primary-foreground/10 p-4">
                <div className="text-2xl font-extrabold">
                  {booksCount != null ? `${booksCount}+` : hasText(s.authorBooksCount) ? s.authorBooksCount : <span className="opacity-50">—</span>}
                </div>
                <div className="text-sm text-primary-foreground/70 mt-0.5">Books Published</div>
              </div>
              <div className="rounded-2xl bg-primary-foreground/10 p-4">
                <div className="text-2xl font-extrabold">
                  {hasText(s.authorAgeRange) ? s.authorAgeRange : <span className="opacity-50">—</span>}
                </div>
                <div className="text-sm text-primary-foreground/70 mt-0.5">Target Readers</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: bio + features */}
        <div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance">
            {hasText(s.authorSectionTitle) ? s.authorSectionTitle : <span className="text-muted-foreground/40">—</span>}
          </h2>

          {hasText(s.authorBio) ? (
            <div className="mt-5 space-y-4 text-muted-foreground leading-relaxed">
              {s.authorBio.split("\n").filter((p) => p.trim()).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : (
            <p className="mt-5 text-muted-foreground/50">—</p>
          )}

          {features.length > 0 && (
            <div className="mt-8 space-y-4">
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
            Browse Namu's Books
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}