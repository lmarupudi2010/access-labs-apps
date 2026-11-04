import React, { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, ArrowLeft, BookOpen, Smartphone, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookCard from "@/components/shared/BookCard";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { categoryLabel } from "@/lib/categoryLabels";

function matches(item, q, fields) {
  const needle = q.toLowerCase();
  return fields.some((f) => hasText(item[f]) && String(item[f]).toLowerCase().includes(needle));
}

function AppResultCard({ app }) {
  return (
    <Link
      to={`/Apps/${app.id}`}
      className="group flex gap-4 rounded-2xl bg-card border border-border soft-shadow p-4 hover:-translate-y-0.5 transition-transform"
    >
      <div className="w-20 h-20 rounded-xl bg-muted overflow-hidden shrink-0">
        {app.imageUrl ? (
          <Image src={app.imageUrl} alt={`${app.name} preview`} className="w-full h-full object-cover" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <Smartphone className="w-7 h-7" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-foreground truncate">{app.name}</h3>
        {hasText(app.tagline) && <p className="text-sm text-muted-foreground line-clamp-2">{app.tagline}</p>}
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">App</span>
      </div>
    </Link>
  );
}

function PrintableResultCard({ p }) {
  return (
    <Link
      to={`/Catalog/Printables/${p.id}`}
      className="group flex gap-4 rounded-2xl bg-card border border-border soft-shadow p-4 hover:-translate-y-0.5 transition-transform"
    >
      <div className="w-20 h-20 rounded-xl bg-muted overflow-hidden shrink-0">
        {p.imageUrl ? (
          <Image src={p.imageUrl} alt={`${p.title} preview`} className="w-full h-full object-cover" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <FileText className="w-7 h-7" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-foreground truncate">{p.title}</h3>
        {hasText(p.category) && <p className="text-sm text-muted-foreground">{categoryLabel(p.category)}</p>}
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">Printable</span>
      </div>
    </Link>
  );
}

export default function SearchResults() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const { setting, loading: settingLoading } = useSiteSetting();
  const [results, setResults] = useState({ books: [], apps: [], printables: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!hasText(q)) {
      setResults({ books: [], apps: [], printables: [] });
      return;
    }
    setLoading(true);
    (async () => {
      const safe = (p, f) => p.catch(() => f);
      const [books, apps, printables] = await Promise.all([
        safe(base44.entities.Book.filter({ isPublished: true }, "sortOrder", 200), []),
        safe(base44.entities.App.filter({ isPublished: true }, "sortOrder", 200), []),
        safe(base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 200), []),
      ]);
      if (cancelled) return;
      setResults({
        books: books.filter((b) => matches(b, q, ["title", "themes", "author"])),
        apps: apps.filter((a) => matches(a, q, ["name", "tagline", "description"])),
        printables: printables.filter((p) => matches(p, q, ["title", "description", "category"])),
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [q]);

  const total = results.books.length + results.apps.length + results.printables.length;

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Search books, apps and printables",
        description:
          "Search our picture books, family safety tools and free printables by title, theme or age — everything in one place.",
      }}
    >
      <article className="container-pad mx-auto max-w-pad py-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-5">
          <ArrowLeft className="w-4 h-4" /> Back home
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <Search className="w-6 h-6 text-primary" />
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">
            {hasText(q) ? <>Results for “{q}”</> : "Search"}
          </h1>
        </div>
        <p className="text-muted-foreground">
          {loading ? "Searching…" : hasText(q) ? `${total} ${total === 1 ? "result" : "results"} across books, apps, and printables` : "Enter a search term to find books, apps, or printables."}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = e.currentTarget.elements.q.value.trim();
            setParams(val ? { q: val } : {});
          }}
          className="mt-6 flex gap-2 max-w-xl"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              defaultValue={q}
              autoFocus
              placeholder="Search by title or theme…"
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-card outline-none focus:border-primary transition-colors"
            />
          </div>
          <button type="submit" className="px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
            Search
          </button>
        </form>

        {!loading && hasText(q) && total === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <p className="text-muted-foreground">No books, apps, or printables matched “{q}”.</p>
          </div>
        )}

        {!loading && total > 0 && (
          <div className="mt-10 space-y-10">
            {results.books.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <BookOpen className="w-5 h-5 text-primary" /> Books ({results.books.length})
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {results.books.map((b) => <BookCard key={b.id} book={b} />)}
                </div>
              </section>
            )}
            {results.apps.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <Smartphone className="w-5 h-5 text-primary" /> Apps ({results.apps.length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {results.apps.map((a) => <AppResultCard key={a.id} app={a} />)}
                </div>
              </section>
            )}
            {results.printables.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4">
                  <FileText className="w-5 h-5 text-primary" /> Printables ({results.printables.length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {results.printables.map((p) => <PrintableResultCard key={p.id} p={p} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </article>
    </PageShell>
  );
}