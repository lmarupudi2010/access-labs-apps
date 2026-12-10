import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import BookLanguageSwitch from "@/components/books/BookLanguageSwitch";
import SpanishEditionBadge from "@/components/books/SpanishEditionBadge";
import { applySeo, bookJsonLd, setHreflang } from "@/lib/seo";
import { resolveImage } from "@/lib/recordImage";
import { authorCreditName } from "@/lib/authors";

// The Spanish view of a book, served at /es/<existing-slug>. It maps to the same
// Book record as the English page — nothing is duplicated or rewritten — and its
// canonical always points back at the English address, with en / es / x-default
// hreflang telling search engines the two are the same story. Books without a
// Spanish edition, and unknown slugs, are simply not found here.
export default function EsBookPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { user } = useAuth();
  const [status, setStatus] = useState("loading");
  const [book, setBook] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const rows = await base44.entities.Book.filter({ slug }, null, 1).catch(() => []);
      const found = rows && rows[0] ? rows[0] : null;
      if (cancelled) return;
      if (!found || !found.isPublished || !found.hasSpanishEdition) {
        setStatus("notfound");
        setHreflang([]);
        return;
      }
      setBook(found);
      setStatus("found");
      const enPath = `/books/${found.slug || found.id}`;
      const esPath = `/es/${found.slug || found.id}`;
      // The Spanish page is canonical for itself: its own address, its own
      // Spanish title and blurb, and a Book node that says the edition is in
      // Spanish. The en / es / x-default alternates tie it to the English page.
      applySeo({
        title: `${found.esTitle || found.title} (Español)`,
        description: found.esDescription || found.short_description || found.description || "",
        image: resolveImage(found),
        path: esPath,
        type: "book",
        locale: "es_ES",
        jsonLd: bookJsonLd(
          {
            ...found,
            title: found.esTitle || found.title,
            short_description: found.esDescription || found.short_description,
            description: found.esDescription || found.description,
            language: "es",
          },
          esPath
        ),
      });
      setHreflang([
        { hreflang: "en", href: enPath },
        { hreflang: "es", href: esPath },
        { hreflang: "x-default", href: enPath },
      ]);
    })();
    return () => {
      cancelled = true;
      setHreflang([]);
    };
  }, [slug]);

  // A Spanish page that does not exist is a real 404, only once loading has
  // finished — never while the record is still being fetched.
  useEffect(() => {
    if (status !== "notfound") return;
    const meta = document.createElement("meta");
    meta.name = "prerender-status-code";
    meta.content = "404";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [status]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const slugValue = book?.slug || book?.id;
  const description = book ? book.esDescription || book.short_description || book.description || "" : "";

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6 flex-wrap">
          <Link to="/" className="hover:text-primary">
            Inicio
          </Link>
          <span>/</span>
          <Link to="/es" className="hover:text-primary">
            Biblioteca en español
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium truncate max-w-[200px]">
            {book?.esTitle || book?.title}
          </span>
        </nav>

        {status === "notfound" || !book ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">
              Esta historia no está disponible en español
            </h1>
            <p className="mt-2 text-muted-foreground">
              Todavía no hay una edición en español de este libro.
            </p>
            <Link to="/es" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Volver a la biblioteca en español
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <BookLanguageSwitch slug={slugValue} language="es" />
              <SpanishEditionBadge book={book} isAdmin={user?.role === "admin"} />
            </div>

            <div className="mt-8 grid gap-8 md:grid-cols-[300px_1fr] md:items-start">
              <div className="mx-auto w-full max-w-[300px]">
                {resolveImage(book) ? (
                  <Image
                    src={resolveImage(book)}
                    alt={`Cover of ${book.esTitle || book.title}${book.author ? ` by ${book.author}` : ""}`}
                    className="w-full rounded-2xl soft-shadow"
                    fittingType="fit"
                  />
                ) : (
                  <div className="aspect-[3/4] w-full rounded-2xl bg-muted flex items-center justify-center text-muted-foreground">
                    <BookOpen className="w-8 h-8" strokeWidth={1.5} />
                  </div>
                )}
              </div>

              <div>
                <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">
                  {book.esTitle || book.title}
                </h1>
                {authorCreditName(book.author) && (
                  <p className="mt-2 text-sm font-semibold text-muted-foreground">{authorCreditName(book.author)}</p>
                )}
                {description && (
                  <p className="mt-5 text-foreground/80 leading-relaxed text-lg whitespace-pre-line">
                    {description}
                  </p>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to={`/read-along/${book.id}`}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    <BookOpen className="w-4 h-4" /> Leer en español
                  </Link>
                  <Link
                    to={`/books/${slugValue}`}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
                  >
                    Ver la página en inglés
                  </Link>
                </div>

                <p className="mt-6 text-sm text-muted-foreground max-w-prose">
                  La versión en inglés es la edición original. Las dos versiones cuentan la misma
                  historia, con las mismas ilustraciones.
                </p>
              </div>
            </div>
          </>
        )}
      </article>
    </PageShell>
  );
}