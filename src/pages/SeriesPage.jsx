import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import { Image } from "@/components/ui/image";
import { sortSeriesBooks } from "@/lib/bookFilters";
import { usePageMeta } from "@/lib/seo";
import { hasText } from "@/lib/homeUtils";

// Series page: the series intro plus every book in reading order.
export default function SeriesPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [series, setSeries] = useState(null);
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const bySlug = await base44.entities.Series.filter({ slug }, null, 1).catch(() => []);
      let found = bySlug && bySlug[0] ? bySlug[0] : null;
      if (!found) found = await base44.entities.Series.get(slug).catch(() => null);
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      setSeries(found);
      setStatus("found");

      const key = found.slug || found.name;
      const all = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []);
      if (cancelled) return;
      setBooks(sortSeriesBooks((all || []).filter((b) => b.series === key || b.series === found.name)));
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  usePageMeta({
    title: series?.name,
    description: series?.description,
    image: series?.cover_image,
    path: series ? `/series/${series.slug || series.id}` : undefined,
  });

  if (settingLoading || status === "loading") return <PageLoader />;

  const linkedCount = Array.isArray(series?.books) ? series.books.length : 0;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">Library</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[220px]">{series?.name}</span>
        </nav>

        {status === "notfound" || !series ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Series not found</h1>
            <Link to="/books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to the library
            </Link>
          </div>
        ) : (
          <>
            <header className="grid md:grid-cols-[240px_1fr] gap-8 items-start">
              {hasText(series.cover_image) ? (
                <div className="rounded-2xl overflow-hidden bg-muted h-56 md:h-64 soft-shadow">
                  <Image src={series.cover_image} alt={series.name} className="w-full h-full object-cover" fittingType="fill" />
                </div>
              ) : (
                <div className="rounded-2xl bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5 h-56 md:h-64 flex items-center justify-center text-primary">
                  <Layers className="w-12 h-12" strokeWidth={1.5} />
                </div>
              )}
              <div>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
                  <Layers className="w-3.5 h-3.5" /> Series
                </span>
                <h1 className="mt-3 text-3xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
                  {series.name}
                </h1>
                {hasText(series.description) && (
                  <p className="mt-4 text-lg text-foreground/80 leading-relaxed whitespace-pre-line">
                    {series.description}
                  </p>
                )}
                <p className="mt-4 text-sm font-semibold text-muted-foreground">
                  {books.length > 0
                    ? `${books.length} ${books.length === 1 ? "book" : "books"} in this series, in reading order`
                    : linkedCount > 0
                      ? `${linkedCount} ${linkedCount === 1 ? "book" : "books"} in this series — not published yet`
                      : "No books in this series yet"}
                </p>
              </div>
            </header>

            <section className="mt-12">
              {books.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
                  {linkedCount > 0
                    ? `These ${linkedCount} ${linkedCount === 1 ? "book is" : "books are"} part of the series but not published yet. They appear here the moment they go live.`
                    : "No published books in this series yet."}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {books.map((b, i) => (
                    <div key={b.id} className="relative">
                      <span className="absolute -top-2 -left-2 z-10 w-9 h-9 rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center text-sm soft-shadow">
                        {i + 1}
                      </span>
                      <BookTile book={b} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="mt-12">
              <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to the library
              </Link>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}