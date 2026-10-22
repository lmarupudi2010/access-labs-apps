import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { hasText } from "@/lib/homeUtils";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";

export default function ReadyBooks() {
  const { setting, loading } = useSiteSetting();
  const [books, setBooks] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("listReadyToPublishBooks", {});
        if (cancelled) return;
        setBooks((res.data || res).books || []);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || books === null) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Ready to read books",
        description:
          "Books ready to open right now: pick a title and start reading, with narration and page-by-page text.",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-12">
        <div className="flex items-center gap-2 text-primary font-semibold text-sm mb-2">
          <Headphones className="w-4 h-4" /> Previews
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">Ready-to-Publish Books</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          A first look at the books that have passed production QA. Flip through the pages and listen along.
        </p>

        {error ? (
          <p className="mt-10 text-muted-foreground">Couldn't load previews right now. Please try again later.</p>
        ) : books.length === 0 ? (
          <div className="mt-12 text-center text-muted-foreground">
            <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-40" strokeWidth={1.5} />
            <p>No books are ready to publish yet. Check back soon.</p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {books.map((b) => (
              <Link
                key={b.id}
                to={`/ReadyBooks/${b.id}`}
                className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300"
              >
                <div className="relative h-56 bg-muted overflow-hidden">
                  {b.coverImageUrl ? (
                    <Image src={b.coverImageUrl} alt={`Cover of ${b.title} by Namu Marupudi`} className="w-full h-full" fittingType="fill" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                      <BookOpen className="w-10 h-10" strokeWidth={1.5} />
                    </div>
                  )}
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <h3 className="font-bold text-foreground leading-tight group-hover:text-primary transition-colors">
                    {b.title}
                  </h3>
                  {hasText(b.author) && <p className="text-sm text-muted-foreground mt-1">by {b.author}</p>}
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    <Headphones className="w-4 h-4" /> Read &amp; listen
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}