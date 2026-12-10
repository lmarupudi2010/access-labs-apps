import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, BookOpen, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import EsBookCard from "@/components/books/EsBookCard";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { applySeo, canonicalUrl, setHreflang } from "@/lib/seo";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { SPANISH_AGE_BANDS, spanishBandOf } from "@/lib/spanishAge";

// Accent-insensitive, so "mariposa" finds "Mariposá" and "nino" finds "niño".
function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

// The Spanish shelf at /es: every published book whose pages really carry a
// Spanish translation, with a search box and age filters. A book appears here
// only after its Spanish pages are written into the book (hasSpanishEdition),
// so this list can never offer a story that cannot be read in Spanish.
export default function EsLibrary() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [books, setBooks] = useState(null);
  const [query, setQuery] = useState("");
  const [band, setBand] = useState("all");

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ isPublished: true, hasSpanishEdition: true }, { sort: "sortOrder", limit: 500 })
      .then((page) => {
        if (cancelled) return;
        const rows = Array.isArray(page) ? page : page?.items || [];
        setBooks(
          withoutArchivedDuplicates(rows).sort((a, b) =>
            String(a.esTitle || a.title || "").localeCompare(String(b.esTitle || b.title || ""), "es")
          )
        );
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applySeo({
      title: "Biblioteca en español: cuentos para leer en español",
      description:
        "Cuentos ilustrados en español para niños de 3 a 12 años, con las mismas ilustraciones que la edición en inglés. Busca por título, autor o edad.",
      path: "/es",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Biblioteca en español",
        description: "Cuentos ilustrados en español para niños de 3 a 12 años.",
        url: canonicalUrl("/es"),
        inLanguage: "es",
      },
    });
    setHreflang([
      { hreflang: "en", href: "/books" },
      { hreflang: "es", href: "/es" },
      { hreflang: "x-default", href: "/books" },
    ]);
    return () => setHreflang([]);
  }, []);

  const counts = useMemo(() => {
    const map = {};
    (books || []).forEach((book) => {
      const id = spanishBandOf(book);
      if (id) map[id] = (map[id] || 0) + 1;
    });
    return map;
  }, [books]);

  const visible = useMemo(() => {
    const term = normalize(query);
    return (books || []).filter((book) => {
      if (band !== "all" && spanishBandOf(book) !== band) return false;
      if (!term) return true;
      return normalize(
        [
          book.esTitle,
          book.title,
          book.esDescription,
          book.description,
          book.short_description,
          book.author,
          book.themes,
        ]
          .filter(Boolean)
          .join(" ")
      ).includes(term);
    });
  }, [books, query, band]);

  if (settingLoading || books === null) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Biblioteca
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-foreground sm:text-4xl">
            Cuentos en español
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Libros ilustrados para leer en español, con las mismas ilustraciones que la edición en
            inglés. {books.length > 0 ? `${books.length} títulos disponibles.` : ""}
          </p>
        </header>

        <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative w-full sm:max-w-sm">
            <span className="sr-only">Buscar en la biblioteca en español</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por título, autor o tema"
              className="h-11 w-full rounded-full border border-input bg-background pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Borrar la búsqueda"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por edad">
            <button
              type="button"
              onClick={() => setBand("all")}
              aria-pressed={band === "all"}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                band === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-foreground/70 hover:text-foreground"
              }`}
            >
              Todas las edades
            </button>
            {SPANISH_AGE_BANDS.map((option) => {
              const active = band === option.id;
              const count = counts[option.id] || 0;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setBand(active ? "all" : option.id)}
                  aria-pressed={active}
                  disabled={count === 0}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-foreground/70 hover:text-foreground"
                  }`}
                >
                  {option.label}
                  <span className="ml-1.5 text-xs font-semibold opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {visible.length > 0 ? (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((book) => (
              <EsBookCard key={book.id} book={book} />
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" strokeWidth={1.5} />
            <p className="text-muted-foreground">
              {books.length === 0
                ? "Todavía no hay libros en español en la biblioteca."
                : "No hay títulos que coincidan con esta búsqueda."}
            </p>
            {books.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setBand("all");
                }}
                className="mt-4 text-sm font-semibold text-primary hover:underline"
              >
                Ver todos los libros
              </button>
            )}
          </div>
        )}

        <p className="mt-10 text-sm text-muted-foreground">
          ¿Buscas la biblioteca completa?{" "}
          <Link to="/books" className="font-semibold text-primary hover:underline">
            Ver todos los libros en inglés
          </Link>
          .
        </p>
      </div>
    </PageShell>
  );
}