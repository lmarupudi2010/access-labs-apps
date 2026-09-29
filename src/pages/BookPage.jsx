import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookHeroPanel from "@/components/books/BookHeroPanel";
import BookInfoTabs from "@/components/books/BookInfoTabs";
import BookRail from "@/components/books/BookRail";
import RelatedPrintables from "@/components/books/RelatedPrintables";
import ReviewSection from "@/components/reviews/ReviewSection";
import { hasText } from "@/lib/homeUtils";
import { sortSeriesBooks, themeTags } from "@/lib/bookFilters";
import { bookJsonLd, usePageMeta } from "@/lib/seo";

// Public book page at /books/{slug} (falls back to the record id). Read-along
// access itself stays gated server-side by the existing reader flow.
export default function BookPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [book, setBook] = useState(null);
  const [seriesBooks, setSeriesBooks] = useState([]);
  const [similar, setSimilar] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      let found = null;
      const bySlug = await base44.entities.Book.filter({ slug }, null, 1).catch(() => []);
      found = bySlug && bySlug[0] ? bySlug[0] : null;
      if (!found) found = await base44.entities.Book.get(slug).catch(() => null);
      if (cancelled) return;
      if (!found || !found.isPublished) {
        setStatus("notfound");
        return;
      }
      setBook(found);
      setStatus("found");

      const all = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []);
      if (cancelled) return;
      const others = (all || []).filter((b) => b.id !== found.id);
      setSeriesBooks(
        found.series ? sortSeriesBooks(others.filter((b) => b.series === found.series)) : []
      );
      const tags = themeTags(found);
      setSimilar(
        others.filter((b) => themeTags(b).some((t) => tags.includes(t))).slice(0, 4)
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const tags = book ? themeTags(book) : [];
  const description = book ? book.long_description || book.description || "" : "";

  // Unique title/description, Open Graph image from the cover and a schema.org
  // Book record (author, age range, Amazon offer).
  usePageMeta({
    title: book?.title,
    description: book?.short_description || book?.description,
    image: book?.coverImageUrl,
    type: "book",
    path: book ? `/books/${book.slug || book.id}` : undefined,
    jsonLd: book ? bookJsonLd(book, `${window.location.origin}/books/${book.slug || book.id}`) : null,
  });

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">
            Library
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{book?.title}</span>
        </nav>

        {status === "notfound" || !book ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
            <Link to="/books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to the library
            </Link>
          </div>
        ) : (
          <>
            <BookHeroPanel book={book} />

            {hasText(description) && (
              <section className="mt-12 max-w-3xl">
                <h2 className="text-2xl font-extrabold text-foreground mb-4">About this story</h2>
                <p className="text-foreground/80 leading-relaxed text-lg whitespace-pre-line">{description}</p>
              </section>
            )}

            <BookInfoTabs book={book} />

            <RelatedPrintables bookId={book.id} />

            {hasText(book.series) && (
              <Link
                to={`/series/${book.series}`}
                className="mt-12 inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-card border border-border font-semibold hover:border-primary/40 transition-colors"
              >
                View the whole series
              </Link>
            )}

            <BookRail
              title="More from this series"
              books={seriesBooks}
              viewAllTo={book.series ? `/series/${book.series}` : null}
            />

            <BookRail
              title="Similar themes"
              books={similar}
              viewAllTo={tags.length ? `/books?theme=${tags[0]}` : null}
            />

            <ReviewSection targetType="Book" targetId={book.id} hideWhenEmpty />

            <div className="mt-12">
              <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to the library
              </Link>
            </div>
          </>
        )}
      </article>
    </PageShell>
  );
}