import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, ChevronRight, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import RecordImage from "@/components/shared/RecordImage";
import { resolveImage } from "@/lib/recordImage";
import SeriesCollections from "@/components/series/SeriesCollections";
import SeriesAgeGuide from "@/components/series/SeriesAgeGuide";
import { isTotaSeries } from "@/lib/totaEditions";
import SeriesVolumeGroup from "@/components/series/SeriesVolumeGroup";
import { hasText } from "@/lib/homeUtils";
import { sortSeriesBooks } from "@/lib/bookFilters";
import { seriesStoryCount } from "@/lib/seriesCounts";
import { loadSeriesBooks } from "@/lib/bookSeries";
import { applySeo, breadcrumbJsonLd } from "@/lib/seo";
import NotFoundMeta from "@/components/seo/NotFoundMeta";

// Public series page at /series/{slug}: series intro plus its books in reading
// order (series_number, falling back to sortOrder).
export default function SeriesPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [series, setSeries] = useState(null);
  const [books, setBooks] = useState([]);
  const [bookCount, setBookCount] = useState(0);
  const [nextCursor, setNextCursor] = useState(null);
  const [moreLoading, setMoreLoading] = useState(false);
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
      const page = await loadSeriesBooks(found);
      if (cancelled) return;
      setBooks(page.books);
      setBookCount(page.total);
      setNextCursor(page.nextCursor);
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
        image: resolveImage(found),
        path: `/series/${found.slug || found.id}`,
        type: "website",
        jsonLd: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Library", path: "/books" },
          { name: "Series", path: "/series" },
          { name: found.name, path: `/series/${found.slug || found.id}` },
        ]),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const loadMore = async () => {
    if (!nextCursor || moreLoading) return;
    setMoreLoading(true);
    try {
      const page = await loadSeriesBooks(series, nextCursor);
      setBooks((current) => sortSeriesBooks([...current, ...page.books]));
      setBookCount(page.total);
      setNextCursor(page.nextCursor);
    } finally { setMoreLoading(false); }
  };

  if (settingLoading || status === "loading") return <PageLoader />;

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

  // The Collections grid below lists the series' volume bundles. Each volume
  // holds a fixed number of stories, which is more than the number of titles
  // published separately so far — so the page states the published count as the
  // one number, and says once, in a sentence, how many stories the volumes hold.
  const volumeBundles = bundles.filter(
    (b) => Array.isArray(b.unlock_volumes) && b.unlock_volumes.length > 0
  );
  const volumeStories = seriesStoryCount(series, bundles, bookCount);

  // One continuous reading-order sequence across the whole series: each section
  // carries the offset of the books before it, so position numbers run 1..N
  // without restarting at every volume.
  const sections = [];
  let position = 0;
  if (volumeGroups.length > 0) {
    volumeGroups.forEach(([volume, list]) => {
      sections.push({ key: `volume-${volume}`, title: `Volume ${volume}`, books: list, startIndex: position });
      position += list.length;
    });
    if (ungrouped.length > 0) {
      sections.push({ key: "more", title: "More in this series", books: ungrouped, startIndex: position });
    }
  } else if (books.length > 0) {
    sections.push({ key: "all", title: "All books in this series", books, startIndex: 0 });
  }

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
            <NotFoundMeta
              title="Series not found"
              description="This series is no longer on the site. Browse every children's book series we publish instead."
            />
            <h1 className="text-2xl font-extrabold text-foreground">Series not found</h1>
            <Link to="/books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to the library
            </Link>
          </div>
        ) : (
          <>
            <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-10 grid md:grid-cols-[220px_1fr] gap-8 items-center">
              <div className="rounded-2xl overflow-hidden bg-card soft-shadow h-56 md:h-64">
                <RecordImage record={series} title={series.name} kind="cover" icon={Layers} fit="contain" />
              </div>
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                  Series
                </span>
                <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
                  {series.name}
                </h1>
                {/* The Ask Tota description holds its summary, its blurb and a
                    "which age" guide in one string; that one is laid out as the
                    author wrote it, with the ages as a short list. */}
                {hasText(series.description) &&
                  (isTotaSeries(series) ? (
                    <SeriesAgeGuide series={series} />
                  ) : (
                    <p className="mt-4 text-foreground/80 leading-relaxed max-w-2xl">{series.description}</p>
                  ))}
                {/* seriesCount for this series, from the one shared rule; with no
                    published title the page says "Coming soon" and nothing else. */}
                {books.length > 0 && (
                  <p className="mt-4 text-sm font-semibold text-muted-foreground">
                    {bookCount} {bookCount === 1 ? "book" : "books"} in this series
                  </p>
                )}
                {volumeStories > bookCount && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Collected in {volumeBundles.length} volumes holding {volumeStories} stories;{" "}
                    {bookCount} of them are published as separate books so far.
                  </p>
                )}
              </div>
            </header>

            <SeriesCollections seriesName={series.name} bundles={bundles} />

            {books.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
                Coming soon.
              </div>
            ) : (
              sections.map((section) => (
                <SeriesVolumeGroup
                  key={section.key}
                  title={section.title}
                  books={section.books}
                  startIndex={section.startIndex}
                />
              ))
            )}

            {nextCursor && (
              <button type="button" onClick={loadMore} disabled={moreLoading}
                className="mt-8 min-h-[44px] rounded-xl border border-border bg-card px-5 py-2.5 font-semibold text-primary hover:bg-muted disabled:opacity-60">
                {moreLoading ? "Loading…" : "Load more books"}
              </button>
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