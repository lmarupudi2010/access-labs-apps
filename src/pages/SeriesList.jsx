import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronRight, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import SeriesCard from "@/components/books/SeriesCard";

const SEO = {
  title: "Book series",
  description:
    "Every children's book series we publish, in reading order — picture books and chapter stories for ages 3 to 12.",
  path: "/series",
};

// The all-series page at /series: one card per series, each opening that
// series' own page with its books in reading order. A series with no published
// book yet is left out rather than advertised empty.
export default function SeriesList() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [rows, published] = await Promise.all([
        base44.entities.Series.list("order", 50).catch(() => []),
        base44.entities.Book.filter({ isPublished: true }, null, 500).catch(() => []),
      ]);
      if (cancelled) return;
      const publishedIds = new Set((published || []).map((b) => b.id));
      setSeries(
        (rows || [])
          .map((s) => ({
            ...s,
            publishedCount: (Array.isArray(s.books) ? s.books : []).filter((id) => publishedIds.has(id)).length,
          }))
          .filter((s) => s.publishedCount > 0)
      );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting} seo={SEO}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">
            Library
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Series</span>
        </nav>

        <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
            <Layers className="w-3.5 h-3.5" /> Series
          </span>
          <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
            Book series
          </h1>
          <p className="mt-4 text-foreground/80 leading-relaxed max-w-2xl">
            Stories that grow with your child — every series we publish, gathered in reading order.
          </p>
          <p className="mt-3 text-sm font-semibold text-muted-foreground">{series.length} series</p>
        </header>

        {series.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
            No series are published yet. Browse the library to meet each story on its own.
          </div>
        ) : (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {series.map((s) => (
              <SeriesCard key={s.id} series={s} publishedCount={s.publishedCount} />
            ))}
          </div>
        )}

        <div className="mt-12">
          <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
            <ArrowLeft className="w-4 h-4" /> Back to the library
          </Link>
        </div>
      </div>
    </PageShell>
  );
}