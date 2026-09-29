import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import PrintableCard from "@/components/shared/PrintableCard";
import ShareButtons from "@/components/shared/ShareButtons";
import { sanitizeHtml } from "@/lib/sanitize";
import { hasText } from "@/lib/homeUtils";
import { applySeo } from "@/lib/seo";

// One guide article at /guides/{slug}, with the books and printables it pairs
// with. Rich body text is sanitized before rendering.
export default function GuidePage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [guide, setGuide] = useState(null);
  const [books, setBooks] = useState([]);
  const [printables, setPrintables] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const bySlug = await base44.entities.Guide.filter({ slug }, null, 1).catch(() => []);
      let found = bySlug && bySlug[0] ? bySlug[0] : null;
      if (!found) found = await base44.entities.Guide.get(slug).catch(() => null);
      if (cancelled) return;
      if (!found || found.status !== "published") {
        setStatus("notfound");
        return;
      }
      setGuide(found);
      setStatus("found");
      applySeo({
        title: found.title,
        description: found.summary || undefined,
        path: `/guides/${found.slug || found.id}`,
        type: "article",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: found.title,
          description: found.summary || undefined,
          author: { "@type": "Organization", name: "Access Labs Apps" },
          publisher: { "@type": "Organization", name: "Access Labs Apps" },
        },
      });

      const [allBooks, allPrintables] = await Promise.all([
        base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []),
        base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 200).catch(() => []),
      ]);
      if (cancelled) return;
      const bookIds = found.related_books || [];
      const printableIds = found.related_printables || [];
      setBooks((allBooks || []).filter((b) => bookIds.includes(b.id)).slice(0, 4));
      setPrintables((allPrintables || []).filter((p) => printableIds.includes(p.id)).slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/guides" className="hover:text-primary">Guides</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{guide?.title}</span>
        </nav>

        {status === "notfound" || !guide ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Guide not found</h1>
            <Link to="/guides" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to guides
            </Link>
          </div>
        ) : (
          <>
            <header className="max-w-3xl">
              {hasText(guide.theme) && (
                <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                  {guide.theme}
                </span>
              )}
              <h1 className="mt-4 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight">
                {guide.title}
              </h1>
              {hasText(guide.summary) && (
                <p className="mt-4 text-lg text-muted-foreground">{guide.summary}</p>
              )}
            </header>

            {hasText(guide.body) && (
              <div
                className="rich-body mt-8 max-w-3xl"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(guide.body) }}
              />
            )}

            <div className="mt-8">
              <ShareButtons title={guide.title} />
            </div>

            {books.length > 0 && (
              <section className="mt-14">
                <h2 className="font-display text-2xl font-extrabold text-foreground mb-5">
                  Stories to read together
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {books.map((book) => (
                    <BookTile key={book.id} book={book} />
                  ))}
                </div>
              </section>
            )}

            {printables.length > 0 && (
              <section className="mt-14">
                <h2 className="font-display text-2xl font-extrabold text-foreground mb-5">
                  Printables for this conversation
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {printables.map((item) => (
                    <PrintableCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            )}

            <div className="mt-12">
              <Link to="/guides" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> All guides
              </Link>
            </div>
          </>
        )}
      </article>
    </PageShell>
  );
}