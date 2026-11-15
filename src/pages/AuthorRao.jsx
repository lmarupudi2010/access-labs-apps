import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Mail } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { AUTHORS } from "@/lib/authors";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import BookCard from "@/components/shared/BookCard";
import { Image } from "@/components/ui/image";

// Rao Marupudi's own profile. Everything on it comes from his book records —
// the count and the shelf are read live, so the page can never credit him with
// a book that is not his.
const profile = AUTHORS["Rao Marupudi"];

export default function AuthorRao() {
  const { setting } = useSiteSetting();
  const [books, setBooks] = useState([]);
  const [count, setCount] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ author: profile.name, isPublished: true }, { sort: "-created_date", limit: 12 })
      .then((page) => {
        if (!cancelled) setBooks(page.items || []);
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    base44.entities.Book
      .count({ author: profile.name, isPublished: true })
      .then((n) => {
        if (!cancelled) setCount(n);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Rao Marupudi, children's author",
        description:
          "Meet Rao Marupudi: the Amazing Me value stories by age, plus colouring books and activity workbooks for young readers.",
        path: profile.href,
      }}
    >
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-secondary/60 to-background" />
        <div className="container-pad mx-auto max-w-pad relative py-16 md:py-24">
          <div className="grid lg:grid-cols-[340px_1fr] gap-10 lg:gap-16 items-center">
            <div className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground mx-auto w-full max-w-sm">
              <div className="flex flex-col items-center text-center">
                {profile.photoUrl ? (
                  <Image
                    src={profile.photoUrl}
                    alt={`${profile.name}, children's author`}
                    fittingType="fill"
                    focalPointX={0.5}
                    focalPointY={0.3}
                    className="w-28 h-28 rounded-full object-cover mb-5 ring-4 ring-primary-foreground/20"
                  />
                ) : (
                  <div className="w-28 h-28 rounded-full bg-accent text-accent-foreground flex items-center justify-center font-heading text-3xl font-extrabold mb-5 ring-4 ring-primary-foreground/20">
                    {profile.initials}
                  </div>
                )}
                <div className="text-2xl font-extrabold">{profile.name}</div>
                <div className="text-primary-foreground/80 mt-1">{profile.role}</div>
                <div className="rounded-2xl bg-primary-foreground/10 p-4 w-full mt-8">
                  <div className="text-2xl font-extrabold">
                    {count != null ? count : <span className="opacity-50">—</span>}
                  </div>
                  <div className="text-sm text-primary-foreground/70 mt-0.5">Books Published</div>
                </div>
              </div>
            </div>

            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-accent/15 text-accent-foreground">
                <BookOpen className="w-3.5 h-3.5" /> About the Author
              </span>
              <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
                Meet {profile.name}
              </h1>
              <p className="mt-5 text-lg text-muted-foreground leading-relaxed max-w-2xl">
                {profile.blurb}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/Catalog/Books"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
                >
                  Browse Books <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/Contact"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-card border border-border text-foreground font-semibold hover:bg-muted transition-colors"
                >
                  <Mail className="w-4 h-4" /> Get in Touch
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad py-16 md:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Books by {profile.name}</h2>
            <p className="mt-2 text-muted-foreground">Every story and workbook credited to him in the catalogue.</p>
          </div>
          <Link
            to="/Catalog/Books"
            className="inline-flex items-center gap-1.5 text-primary font-semibold hover:gap-2.5 transition-all"
          >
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
            {books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
}