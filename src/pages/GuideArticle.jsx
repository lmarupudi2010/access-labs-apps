import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import GuideCard from "@/components/guides/GuideCard";
import { sanitizeHtml } from "@/lib/sanitize";
import { usePageMeta } from "@/lib/seo";
import { hasText } from "@/lib/homeUtils";
import BookTile from "@/components/books/BookTile";
import PrintableCard from "@/components/shared/PrintableCard";

// Guide article: parent- and teacher-facing articles with the books and
// printables that go with them. Body HTML is sanitised before rendering.
export default function GuideArticle() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [guide, setGuide] = useState(null);
  const [books, setBooks] = useState([]);
  const [printables, setPrintables] = useState([]);
  const [more, setMore] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const bySlug = await base44.entities.Guide.filter({ slug }, null, 1).catch(() => []);
      let found = bySlug && bySlug[0] ? bySlug[0] : null;
      if (!found) found = await base44.entities.Guide.get(slug).catch(() => null);
      if (cancelled) return;
      if (!found || found.status === "draft") {
        setStatus("notfound");
        return;
      }
      setGuide(found);
      setStatus("found");

      const [relatedBooks, relatedPrintables, others] = await Promise.all([
        Promise.all((found.related_books || []).map((id) => base44.entities.Book.get(id).catch(() => null))),
        Promise.all((found.related_printables || []).map((id) => base44.entities.Printable.get(id).catch(() => null))),
        base44.entities.Guide.filter({ status: "published" }, "-updated_date", 12).catch(() => []),
      ]);
      if (cancelled) return;
      setBooks(relatedBooks.filter((b) => b && b.isPublished));
      setPrintables(relatedPrintables.filter((p) => p && p.isPublished));
      setMore((others || []).filter((g) => g.id !== found.id).slice(0, 3));
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  usePageMeta({
    title: guide?.title,
    description: guide?.summary,
    type: "article",
    path: guide ? `/guides/${guide.slug || guide.id}` : undefined,
  });

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/guides" className="hover:text-primary">Guides</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[220px]">{guide?.title}</span>
        </nav>

        {status === "notfound" || !guide ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Guide not found</h1>
            <Link to="/guides" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to guides
            </Link>
          </div>
        ) : (
          <div className="max-w-3xl">
            {hasText(guide.theme) && (
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                {guide.theme}
              </span>
            )}
            <h1 className="mt-4 text-3xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
              {guide.title}
            </h1>
            {hasText(guide.summary) && (
              <p className="mt-4 text-lg text-muted-foreground leading-relaxed">{guide.summary}</p>
            )}

            {hasText(guide.body) && (
              <div
                className="rich-body mt-8"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(guide.body) }}
              />
            )}
          </div>
        )}

        {books.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-extrabold text-foreground mb-6">Read these together</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {books.map((b) => (
                <BookTile key={b.id} book={b} />
              ))}
            </div>
          </section>
        )}

        {printables.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-extrabold text-foreground mb-6">Printables that go with it</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {printables.map((p) => (
                <PrintableCard key={p.id} item={p} />
              ))}
            </div>
          </section>
        )}

        {more.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-extrabold text-foreground mb-6">More guides</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {more.map((g) => (
                <GuideCard key={g.id} guide={g} />
              ))}
            </div>
          </section>
        )}

        <div className="mt-12 flex flex-wrap items-center gap-4">
          <Link to="/guides" className="inline-flex items-center gap-1.5 text-primary font-semibold">
            <ArrowLeft className="w-4 h-4" /> All guides
          </Link>
          <Link to="/safety" className="inline-flex items-center gap-1.5 text-primary font-semibold">
            Family Safety Corner
          </Link>
        </div>
      </article>
    </PageShell>
  );
}