import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, ChevronRight, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import SeriesCollections from "@/components/series/SeriesCollections";
import SeriesVolumeGroup from "@/components/series/SeriesVolumeGroup";
import { hasText } from "@/lib/homeUtils";
import { sortSeriesBooks } from "@/lib/bookFilters";
import { applySeo } from "@/lib/seo";

// Public series page at /series/{slug}: series intro plus its books in reading
// order (series_number, falling back to sortOrder).
export default function SeriesPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [series, setSeries] = useState(null);
  const [books, setBooks] = useState([]);
  const [bundles, setBundles] = useState([]);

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
      const all = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []);
      if (cancelled) return;
      const inSeries = (all || []).filter(
        (b) => b.series === found.id || (found.slug && b.series === found.slug)
      );
      setBooks(sortSeriesBooks(inSeries));
      const products = await base44.entities.DigitalProduct.filter(
        { isPublished: true },
        "sort_order",
        100
      ).catch(() => []);
      if (cancelled) return;
      setBundles(
        (products || []).filter(
          (p) =>
            p.category === "Book Collection" &&
            typeof p.title === "string" &&
            p.title.startsWith(`${found.name} `)
        )
      );
      setStatus("found");
      applySeo({
        title: found.name,
        description: found.description || `The ${found.name} series — read-along picture books in reading order.`,
        image: found.cover_image,
        path: `/series/${found.slug || found.id}`,
        type: "website",
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const linkedCount = series && series.books ? series.books.length : 0;

  // The series page groups its books into volumes; anything without a volume is
  // listed on its own underneath.
  const byVolume = new Map();
  const ungrouped = [];
  books.forEach((book) => {
    const volume = Number(book.volume);
    if (Number.isFinite(volume) && volume > 0) {
      if (!byVolume.has(volume)) byVolume.set(volume, []);
      byVolume.get(volume).push(book);
    } else {
      ungrouped.push(book);
    }
  });
  const volumeGroups = [...byVolume.entries()].sort((a, b) => a[0] - b[0]);

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">Library</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{series?.name}</span>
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
            <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-10 grid md:grid-cols-[220px_1fr] gap-8 items-center">
              <div className="rounded-2xl overflow-hidden bg-card soft-shadow h-56 md:h-64">
                {series.cover_image ? (
                  <Image
                    src={series.cover_image}
                    alt={`${series.name} series`}
                    className="w-full h-full object-cover"
                    fittingType="fill"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-primary/40">
                    <Layers className="w-12 h-12" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                  Series
                </span>
                <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
                  {series.name}
                </h1>
                {hasText(series.description) && (
                  <p className="mt-4 text-foreground/80 leading-relaxed max-w-2xl">{series.description}</p>
                )}
                <p className="mt-4 text-sm font-semibold text-muted-foreground">
                  {books.length > 0
                    ? `${books.length} ${books.length === 1 ? "story" : "stories"} in this series${
                        volumeGroups.length > 0 ? ` · ${volumeGroups.length} volumes` : " · in reading order"
                      }`
                    : linkedCount > 0
                      ? `${linkedCount} ${linkedCount === 1 ? "book" : "books"} in this series · publishing soon`
                      : "Series"}
                </p>
              </div>
            </header>

            <SeriesCollections seriesName={series.name} bundles={bundles} />

            {books.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
                {linkedCount > 0
                  ? "The books in this series are being prepared. They'll appear here in reading order as soon as they're published."
                  : "No books are linked to this series yet."}
              </div>
            ) : volumeGroups.length > 0 ? (
              <>
                {volumeGroups.map(([volume, list]) => (
                  <SeriesVolumeGroup key={volume} title={`Volume ${volume}`} books={list} />
                ))}
                {ungrouped.length > 0 && (
                  <SeriesVolumeGroup title="More in this series" books={ungrouped} />
                )}
              </>
            ) : (
              <SeriesVolumeGroup title="All books in this series" books={books} />
            )}

            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3">
              <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to the library
              </Link>
              <Link to="/series" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <Layers className="w-4 h-4" /> All series
              </Link>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}