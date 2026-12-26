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
import { seriesStoryCount } from "@/lib/seriesCounts";
import { loadAllSeriesBooks } from "@/lib/bookSeries";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";
import { findSeries, seriesAgeLabel } from "@/lib/seriesCatalog";
import { bandForLowestAge } from "@/lib/ageBands";
import { applySeo, breadcrumbJsonLd } from "@/lib/seo";
import NotFoundMeta from "@/components/seo/NotFoundMeta";

// The ages a reader can narrow a series to. A book sits in the one band its
// lowest age falls in, the same rule the library uses.
const SERIES_AGES = [
  { id: "3-5", label: "Ages 3–5" },
  { id: "6-8", label: "Ages 6–8" },
  { id: "9-12", label: "Ages 9–12" },
  { id: "13+", label: "Teens" },
];

// Public series page at /series/{slug}: series intro plus its books in reading
// order (series_number, falling back to sortOrder).
export default function SeriesPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [series, setSeries] = useState(null);
  const [books, setBooks] = useState([]);
  const [age, setAge] = useState("");
  const [bundles, setBundles] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      setAge("");
      const found = await findSeries(slug);
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      setSeries(found);
      const page = await loadAllSeriesBooks(found);
      if (cancelled) return;
      setBooks(withoutRestrictedBooks(page.books));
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

  if (settingLoading || status === "loading") return <PageLoader />;

  const bookCount = books.length;
  const shown = age ? books.filter((book) => bandForLowestAge(book) === age) : books;
  const ageCounts = Object.fromEntries(
    SERIES_AGES.map((choice) => [
      choice.id,
      books.filter((book) => bandForLowestAge(book) === choice.id).length,
    ])
  );

  // The series page groups its books into volumes; anything without a volume is
  // listed on its own underneath.
  const byVolume = new Map();
  const ungrouped = [];
  shown.forEach((book) => {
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
  } else if (shown.length > 0) {
    sections.push({ key: "all", title: "All books in this series", books: shown, startIndex: 0 });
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
            <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-10 grid md:grid-cols-[280px_1fr] gap-8 items-center">
              <div className="rounded-2xl bg-muted soft-shadow aspect-square w-full">
                <RecordImage record={series} title={series.name} kind="cover" icon={Layers} fit="contain" />
              </div>
              <div>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                    Series
                  </span>
                  {seriesAgeLabel(series.ageBand) && (
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                      {seriesAgeLabel(series.ageBand)}
                    </span>
                  )}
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
                {bookCount > 0 && (
                  <p className="mt-4 text-sm font-semibold text-muted-foreground">
                    {age
                      ? `${shown.length} of ${bookCount} ${bookCount === 1 ? "book" : "books"} in this series`
                      : `${bookCount} ${bookCount === 1 ? "book" : "books"} in this series`}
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

            <SeriesCollections seriesName={series.name} bundles={bundles} books={books} />

            {bookCount > 0 && !series.readerBookBand && (
              <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter this series by age">
                <button
                  type="button"
                  aria-pressed={age === ""}
                  onClick={() => setAge("")}
                  className={`min-h-[44px] rounded-full px-4 text-sm font-semibold border ${
                    age === "" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"
                  }`}
                >
                  All ages
                </button>
                {SERIES_AGES.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    aria-pressed={age === choice.id}
                    disabled={ageCounts[choice.id] === 0}
                    onClick={() => setAge(choice.id)}
                    className={`min-h-[44px] rounded-full px-4 text-sm font-semibold border disabled:opacity-40 ${
                      age === choice.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-foreground border-border"
                    }`}
                  >
                    {choice.label} ({ageCounts[choice.id]})
                  </button>
                ))}
              </div>
            )}

            {bookCount === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
                Coming soon.
              </div>
            ) : shown.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
                No books in this series for that age.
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