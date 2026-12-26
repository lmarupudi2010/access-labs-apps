import React, { useEffect, useState } from "react";
import { useParams, Link, Navigate } from "react-router-dom";
import { ChevronRight, ArrowLeft, BookOpen, CalendarPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import ReviewSection from "@/components/reviews/ReviewSection";
import ParentTestimonials from "@/components/reviews/ParentTestimonials";
import RatingBadge from "@/components/reviews/RatingBadge";
import DetailSections from "@/components/shared/DetailSections";
import BookSpreadGallery from "@/components/books/BookSpreadGallery";
import BookProductDetails from "@/components/books/BookProductDetails";
import BookReadsCounter from "@/components/books/BookReadsCounter";
import RelatedItems from "@/components/shared/RelatedItems";
import ShareButtons from "@/components/shared/ShareButtons";
import ReadAlongAccess from "@/components/shared/ReadAlongAccess";
import AuthorLink from "@/components/shared/AuthorLink";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { isColoringBook } from "@/lib/coloringBooks";
import { categoryLabel } from "@/lib/categoryLabels";
import { ageText } from "@/lib/ageBands";
import { displayTitle } from "@/lib/displayTitle";
import BookFinishButton from "@/components/progress/BookFinishButton";
import ContinueReading from "@/components/reader/ContinueReading";
import OfflineBookButton from "@/components/pwa/OfflineBookButton";
import TagChips from "@/components/shared/TagChips";
import { recordView } from "@/lib/recommendations";
import BookPriceBlock from "@/components/books/BookPriceBlock";
import AmazonPaperbackLine from "@/components/books/AmazonPaperbackLine";
import GiftBookButton from "@/components/books/GiftBookButton";
import PaperbackButton from "@/components/shared/PaperbackButton";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";
import { applySeo, bookJsonLd, bookSeoDescription, bookSeoTitle } from "@/lib/seo";

export default function BookDetail() {
  const { id } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState("loading");
  // The clean address for a book is /books/{slug}; this older id-based address
  // hands the visitor over to it. Books with no slug stay here.
  const [redirectTo, setRedirectTo] = useState(null);
  const { pending: checkoutPending } = useCheckoutReturn();
  // Coloring books are printables — no read-along, no narration, no reading session.
  const coloring = isColoringBook(book);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        const b = await base44.entities.Book.get(id);
        if (cancelled) return;
        if (!b || !b.isPublished) {
          setStatus("notfound");
          return;
        }
        setBook(b);
        setStatus("found");
        if (b.slug) setRedirectTo(`/books/${b.slug}`);
        recordView("Book", b.id, b.themes);
        try {
          base44.analytics?.track({
            eventName: "book_view",
            properties: { book_id: b.id, title: b.title, category: b.category || "" },
          });
        } catch {}
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Each book gets its own title, description and Book schema. The library
  // shows the same book at its slug URL, so that URL is the canonical one
  // whenever the book has a slug — the two pages never compete in search.
  useEffect(() => {
    if (status !== "found" || !book) return;
    applySeo({
      // The same book meta as /books/{slug}, so both addresses of one title
      // carry one title, one description and the book's own cover.
      title: bookSeoTitle(book),
      fullTitle: true,
      description: bookSeoDescription(book),
      image: String(book.coverImageUrl || "").trim() || undefined,
      path: book.slug ? `/books/${book.slug}` : `/books/${book.id}`,
      type: "book",
      jsonLd: bookJsonLd(book),
    });
  }, [status, book]);

  if (redirectTo) return <Navigate to={redirectTo} replace />;
  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">Books</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{displayTitle(book?.title)}</span>
        </nav>

        {status === "notfound" || !book ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
            <Link to="/books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to books
            </Link>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-[280px_1fr] gap-8">
              <div className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[3/4]">
                <BookCover record={book} title={displayTitle(book.title)} alt={`Cover of ${displayTitle(book.title)}${book.author ? ` by ${book.author}` : ""}`} />
              </div>
              <div>
                {hasText(book.category) && (
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                    {categoryLabel(book.category)}
                  </span>
                )}
                <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground leading-tight">{displayTitle(book.title)}</h1>
                {hasText(book.author) && (
                  <p className="mt-2 text-muted-foreground">
                    by <AuthorLink name={book.author} />
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <RatingBadge targetType="Book" targetId={book.id} />
                  <BookReadsCounter bookId={book.id} />
                </div>
                {hasText(book.themes) && (
                  <div className="mt-4">
                    <TagChips themes={book.themes} catalogRoute="/books" />
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                  {ageText(book) && <span>{ageText(book)}</span>}
                  {/* A coloring or activity book is not read, so it never
                      claims a reading level. */}
                  {!coloring && hasText(book.readingLevel) && (
                    <span>Reading Level: {book.readingLevel}</span>
                  )}
                </div>
                {coloring ? (
                  <div className="mt-6">
                    <ColoringBookActions book={book} />
                    <p className="mt-3 text-sm text-muted-foreground">
                      A printable coloring book — download the PDF or print it, then color the pages in.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mt-6 flex flex-wrap items-center gap-4">
                      <BookPriceBlock book={book} />
                      <ReadAlongAccess book={book} pending={checkoutPending} />
                      <PaperbackButton
                        book={book}
                        always
                        withPrice
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors"
                      />
                    </div>
                    <AmazonPaperbackLine book={book} className="mt-4 max-w-xl" />
                    <div className="mt-4">
                      <GiftBookButton book={book} />
                    </div>
                    <div className="mt-4">
                      <BookFinishButton bookId={book.id} bookTitle={book.title} />
                    </div>
                    <div className="mt-4">
                      <ContinueReading bookId={book.id} />
                    </div>
                    <OfflineBookButton book={book} />
                    <div className="mt-3">
                      <Link to={`/readingschedule?bookId=${book.id}`} className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline">
                        <CalendarPlus className="w-4 h-4" /> Schedule a reading session
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>

            <BookProductDetails book={book} />

            {hasText(book.description) && (
              <section className="mt-10">
                <h2 className="text-2xl font-extrabold text-foreground mb-4">Story Summary</h2>
                <p className="text-foreground/80 leading-relaxed text-lg max-w-3xl">{book.description}</p>
              </section>
            )}

            <BookSpreadGallery bookId={book.id} bookTitle={book.title} galleryImages={book.galleryImages} />

            <div className="mt-8">
              <ShareButtons title={displayTitle(book.title)} slug={book.slug || book.title} />
            </div>

            <DetailSections specs={book.specs} />
            <ReviewSection targetType="Book" targetId={book.id} />

            <ParentTestimonials excludeType="Book" excludeId={book.id} />

            <RelatedItems entityName="Book" category={book.category} currentId={book.id} />

            <div className="mt-10">
              <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to all books
              </Link>
            </div>
          </div>
        )}
      </article>
    </PageShell>
  );
}