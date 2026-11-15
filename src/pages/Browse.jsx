import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Sparkles, Calendar, BookOpen, ArrowRight, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { AGE_BANDS, THEME_ORDER, ageRangeOf, themeLabel, themeTags } from "@/lib/bookFilters";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";
import BookFinder from "@/components/books/BookFinder";
import CategoryCard from "@/components/browse/CategoryCard";
import { applySeo } from "@/lib/seo";

const THEME_LIMIT = 12;

function inBand(item, band) {
  const range = ageRangeOf(item);
  if (!range) return false;
  return range[0] <= band.max && range[1] >= band.min;
}

export default function Browse() {
  const { setting, loading } = useSiteSetting();
  const { pending: checkoutPending } = useCheckoutReturn();
  const [books, setBooks] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  // Browse is a public landing page — give it its own title and description.
  useEffect(() => {
    applySeo({
      title: "Browse books and printables by theme and age",
      description:
        "Find the right story or printable in a click: browse every title by theme and age range, with read-along narration for ages 3 to 12.",
      path: "/Browse",
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Every published book, so a theme or age count on this page is the
        // whole catalogue's count and can never be a truncated slice of it.
        const b = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500);
        if (cancelled) return;
        setBooks(b);
      } catch {
        /* keep empty */
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { hash } = useLocation();

  // /Browse#age is the age chooser. Its section only mounts once the books have
  // loaded, which is later than the router's own hash scroll, so the anchor has
  // to be honoured here — otherwise the visitor lands at the top of the page on
  // a phone and on a desktop alike.
  useEffect(() => {
    if (loading || loadingData || hash !== "#age") return;
    const timer = window.setTimeout(() => {
      document.getElementById("age")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [hash, loading, loadingData]);

  if (loading || loadingData) return <PageLoader />;

  // Themes are the real subjects a book carries, never the raw free-text field,
  // which also holds series and volume labels. Most-used first, capped short.
  const themeMap = {};
  for (const b of books) {
    for (const t of themeTags(b)) themeMap[t] = (themeMap[t] || 0) + 1;
  }
  const themes = THEME_ORDER.filter((t) => themeMap[t] > 0)
    .sort((a, b) => themeMap[b] - themeMap[a])
    .slice(0, THEME_LIMIT);

  // The overlapping age labels in the records group into the catalogue's four
  // bands; each count is the books that band's card opens.
  const ages = AGE_BANDS.map((band) => ({
    ...band,
    count: books.filter((b) => inBand(b, band)).length,
  })).filter((band) => band.count > 0);

  // Each category shows a real cover from the books inside it, so the card tells a
  // parent what they are choosing between before they click.
  const themeCover = {};
  const ageCover = {};
  for (const b of books) {
    const cover = b.coverImageUrl;
    if (!cover) continue;
    for (const t of themeTags(b)) if (!themeCover[t]) themeCover[t] = cover;
    for (const band of AGE_BANDS) if (!ageCover[band.id] && inBand(b, band)) ageCover[band.id] = cover;
  }

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Browse</span>
        </nav>

        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Browse by Theme & Age</h1>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          Jump straight to the books and printables that fit your child best. Pick a theme they love or an age range that matches where they are now.
        </p>

        {/* The same filters the Library uses, here on the Browse page: age,
            theme, skill, format and series combine, the count is live, and
            every pick stays in the address so a filtered view can be shared.
            On a phone they open as a slide-up panel. */}
        <section id="book-results" className="mt-10 scroll-mt-24">
          <BookFinder
            title="Find a book"
            subheading="Combine an age, a theme, a skill, a format or a series. Your picks stay in the link, so you can share exactly what you found."
            limit={8}
          />
        </section>

        {/* Themes */}
        <section className="mt-12">
          <div className="flex items-center gap-2 mb-5">
            <Sparkles className="w-5 h-5 text-accent" />
            <h2 className="text-2xl font-extrabold text-foreground">Browse by Theme</h2>
          </div>
          {themes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Themes will appear here once books have themes assigned.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {themes.map((t) => (
                <CategoryCard
                  key={t}
                  to={`/Catalog/Books?theme=${encodeURIComponent(t)}`}
                  title={themeLabel(t)}
                  count={themeMap[t]}
                  countLabel={themeMap[t] === 1 ? "book" : "books"}
                  image={themeCover[t]}
                  icon={BookOpen}
                />
              ))}
            </div>
          )}
        </section>

        {/* Age ranges */}
        <section id="age" className="mt-14 scroll-mt-24">
          <div className="flex items-center gap-2 mb-5">
            <Calendar className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-extrabold text-foreground">Browse by Age Range</h2>
          </div>
          {ages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Age ranges will appear here once content is tagged with ages.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {ages.map((band) => (
                <CategoryCard
                  key={band.id}
                  to={`/Catalog/Books?ageRange=${encodeURIComponent(band.id)}`}
                  title={band.label}
                  count={band.count}
                  countLabel={band.count === 1 ? "title" : "titles"}
                  image={ageCover[band.id]}
                  icon={Calendar}
                />
              ))}
            </div>
          )}
        </section>

        {/* Quick links */}
        <section className="mt-14 rounded-2xl bg-muted/50 border border-border p-6 md:p-8">
          <h2 className="text-lg font-extrabold text-foreground mb-4">Or jump straight to a catalog</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/Catalog/Books" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-card border border-border text-sm font-semibold hover:border-primary/40">
              <BookOpen className="w-4 h-4" /> Books
            </Link>
            <Link to="/Catalog/Printables" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-card border border-border text-sm font-semibold hover:border-primary/40">
              <FileText className="w-4 h-4" /> Printables
            </Link>
            <Link to="/Catalog/Apps" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-card border border-border text-sm font-semibold hover:border-primary/40">
              <ArrowRight className="w-4 h-4" /> Apps
            </Link>
          </div>
        </section>
      </div>
    </PageShell>
  );
}