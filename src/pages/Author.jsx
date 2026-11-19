import React, { useEffect, useState } from "react";
import { applySeo } from "@/lib/seo";
import { Link } from "react-router-dom";
import { Heart, Users, Sparkles, ArrowRight, BookOpen, Mail, Quote } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { hasText, parseFeatures } from "@/lib/homeUtils";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookCard from "@/components/shared/BookCard";
import AuthorExpertise from "@/components/author/AuthorExpertise";
import { AUTHORS } from "@/lib/authors";

const FEATURE_ICONS = [Heart, Users, Sparkles];

export default function Author() {
  React.useEffect(() => {
    applySeo({
      title: "Namu Marupudi, children's author",
      description:
        "Meet Namu Marupudi: original children's books that build emotional intelligence and social awareness for ages 3 to 12.",
      path: "/author/namu-marupudi",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  const [books, setBooks] = useState([]);
  const [booksCount, setBooksCount] = useState(null);
  const s = setting || {};
  const features = parseFeatures(s.authorFeatures);
  // This is Namu's own profile page, so it names one author and carries that
  // author's own biography — never the combined credit. The Meet the Authors
  // section links to both authors' pages.
  const authorName = "Namu Marupudi";
  const profile = AUTHORS[authorName];

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ isPublished: true, author: authorName }, { sort: "-sortOrder", limit: 8 })
      .then((page) => {
        if (!cancelled) setBooks(page.items || []);
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    base44.entities.Book
      .count({ isPublished: true, author: authorName })
      .then((n) => { if (!cancelled) setBooksCount(n); })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      {/* Warm hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-secondary/60 to-background" />
        <div className="container-pad mx-auto max-w-pad relative py-16 md:py-24">
          <div className="grid lg:grid-cols-[340px_1fr] gap-10 lg:gap-16 items-center">
            {/* Portrait card */}
            <div className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground mx-auto w-full max-w-sm">
              <div className="flex flex-col items-center text-center">
                <div className="w-24 h-24 rounded-full bg-accent text-accent-foreground flex items-center justify-center text-3xl font-extrabold mb-5 ring-4 ring-primary-foreground/20">
                  {authorName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                </div>
                <div className="text-2xl font-extrabold">{authorName}</div>
                <div className="text-primary-foreground/80 mt-1">
                  {hasText(s.authorRole) ? s.authorRole : <span className="opacity-40">—</span>}
                </div>
                <div className="grid grid-cols-2 gap-4 w-full mt-8">
                  <div className="rounded-2xl bg-primary-foreground/10 p-4">
                    <div className="text-2xl font-extrabold">
                      {booksCount != null ? booksCount : <span className="opacity-50">—</span>}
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

            {/* Intro */}
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-accent/15 text-accent-foreground">
                <Sparkles className="w-3.5 h-3.5" /> About the Author
              </span>
              <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
                {hasText(s.authorSectionTitle) ? s.authorSectionTitle : `Meet ${authorName}`}
              </h1>
              <p className="mt-5 text-lg text-muted-foreground leading-relaxed line-clamp-4">
                {profile.blurb}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/books"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
                >
                  Browse Books <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-card border border-border text-foreground font-semibold hover:bg-muted transition-colors"
                >
                  <Mail className="w-4 h-4" /> Get in Touch
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Background & professional expertise — the author's real qualifications,
          filled in from Admin > Site. Placed straight after the hero so a parent
          meets the credentials before the biography. */}
      <AuthorExpertise
        authorName={authorName}
        role={s.authorRole}
        credentials={s.authorCredentials}
      />

      {/* Background / Bio — this author's own biography, never the other author's. */}
      {hasText(profile.blurb) && (
        <section className="container-pad mx-auto max-w-3xl py-16 md:py-20">
          <div className="rounded-3xl bg-card border border-border soft-shadow p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Quote className="w-5 h-5" />
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Background & Journey</h2>
            </div>
            <div className="space-y-4 text-muted-foreground leading-relaxed text-[1.0625rem]">
              <p>{profile.blurb}</p>
            </div>
          </div>
        </section>
      )}

      {/* Professional highlights */}
      {features.length > 0 && (
        <section className="container-pad mx-auto max-w-pad py-6 md:py-10">
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground text-center">What Drives the Work</h2>
          <p className="mt-2 text-center text-muted-foreground">The principles behind every story, app, and resource.</p>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => {
              const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
              return (
                <div key={i} className="rounded-2xl bg-card border border-border soft-shadow p-6 hover:-translate-y-1 transition-transform duration-300">
                  <span className="w-12 h-12 rounded-xl bg-accent/15 text-accent-foreground flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6" strokeWidth={2} />
                  </span>
                  <div className="font-bold text-foreground text-lg">{f.title}</div>
                  {hasText(f.desc) && <div className="text-sm text-muted-foreground mt-2 leading-relaxed">{f.desc}</div>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Works showcase */}
      <section className="container-pad mx-auto max-w-pad py-16 md:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">From the Library</h2>
            <p className="mt-2 text-muted-foreground">A selection of books crafted for young, curious readers.</p>
          </div>
          <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold hover:gap-2.5 transition-all">
            View all books <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {books.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-muted-foreground/40" strokeWidth={1.5} />
            <p className="mt-3 text-muted-foreground">New stories are on the way — check back soon.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {books.slice(0, 8).map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </section>

      {/* CTA */}
      <section className="container-pad mx-auto max-w-pad pb-20">
        <div className="rounded-3xl bg-gradient-to-br from-primary to-primary/85 p-10 md:p-14 text-center text-primary-foreground soft-shadow-lg">
          <h2 className="text-2xl md:text-3xl font-extrabold">Let's build safer, kinder digital homes — together.</h2>
          <p className="mt-3 text-primary-foreground/80 max-w-xl mx-auto">
            Have a question, collaboration idea, or just want to say hello? I'd love to hear from you.
          </p>
          <Link
            to="/contact"
            className="mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 transition-colors"
          >
            Reach Out <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </PageShell>
  );
}