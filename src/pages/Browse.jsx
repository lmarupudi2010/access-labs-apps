import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Sparkles, Calendar, BookOpen, ArrowRight, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { hasText } from "@/lib/homeUtils";
import { categoryLabel } from "@/lib/categoryLabels";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";
import BookFinder from "@/components/books/BookFinder";
import { applySeo } from "@/lib/seo";

function splitThemes(v) {
  return String(v || "")
    .split(",")
    .map((s) => s.trim())
    .filter(hasText);
}

const ageSort = (a, b) => {
  const na = parseInt(a, 10);
  const nb = parseInt(b, 10);
  if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
  return String(a).localeCompare(String(b));
};

function Card({ to, title, count, countLabel, icon: Icon, accent }) {
  return (
    <Link
      to={to}
      className="group relative rounded-2xl border border-border bg-card p-5 soft-shadow hover:border-primary/40 hover:-translate-y-0.5 transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              accent ? "bg-accent/15 text-accent" : "bg-primary/10 text-primary"
            }`}
          >
            <Icon className="w-5 h-5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h3 className="font-bold text-foreground truncate">{title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {count} {countLabel}
            </p>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-muted-foreground/50 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>
    </Link>
  );
}

export default function Browse() {
  const { setting, loading } = useSiteSetting();
  const { pending: checkoutPending } = useCheckoutReturn();
  const [books, setBooks] = useState([]);
  const [printables, setPrintables] = useState([]);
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
        const [b, p] = await Promise.all([
          base44.entities.Book.filter({ isPublished: true }, "sortOrder", 200),
          base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 200),
        ]);
        if (cancelled) return;
        setBooks(b);
        setPrintables(p);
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

  if (loading || loadingData) return <PageLoader />;

  const themeMap = {};
  for (const b of books) {
    for (const t of splitThemes(b.themes)) {
      themeMap[t] = (themeMap[t] || 0) + 1;
    }
  }
  const themes = Object.keys(themeMap).sort((a, b) => a.localeCompare(b));

  const ageMap = {};
  for (const b of books) {
    if (hasText(b.ageRange)) ageMap[b.ageRange] = (ageMap[b.ageRange] || 0) + 1;
  }
  for (const p of printables) {
    if (hasText(p.ageRange)) ageMap[p.ageRange] = (ageMap[p.ageRange] || 0) + 1;
  }
  const ages = Object.keys(ageMap).sort(ageSort);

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

        <section className="mt-10">
          <BookFinder
            books={books}
            limit={8}
            title="Find a book"
            subheading="Filter by age, theme, skill or format — the address keeps your choices, so you can share it."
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {themes.map((t) => (
                <Card
                  key={t}
                  to={`/Catalog/Books?theme=${encodeURIComponent(t)}`}
                  title={categoryLabel(t)}
                  count={themeMap[t]}
                  countLabel={themeMap[t] === 1 ? "book" : "books"}
                  icon={BookOpen}
                  accent
                />
              ))}
            </div>
          )}
        </section>

        {/* Age ranges */}
        <section className="mt-14">
          <div className="flex items-center gap-2 mb-5">
            <Calendar className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-extrabold text-foreground">Browse by Age Range</h2>
          </div>
          {ages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Age ranges will appear here once content is tagged with ages.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ages.map((a) => (
                <Card
                  key={a}
                  to={`/Catalog/Books?ageRange=${encodeURIComponent(a)}`}
                  title={a}
                  count={ageMap[a]}
                  countLabel={ageMap[a] === 1 ? "title" : "titles"}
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