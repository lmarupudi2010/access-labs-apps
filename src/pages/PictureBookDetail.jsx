import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, ExternalLink, FileText, Loader2 } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { Image } from "@/components/ui/image";
import { base44 } from "@/api/base44Client";
import { formatDay } from "@/lib/pictureBooks";
import { displayTitle } from "@/lib/displayTitle";

// One live picture book, read on the page: the read-along edition is embedded
// and also opens in its own tab, with the guide beside it. Editor-only links
// (covers, interior PDFs, the archive) are never part of this payload.
export default function PictureBookDetail() {
  const { slug } = useParams();
  const [state, setState] = useState({ loading: true, book: null, failed: false });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, book: null, failed: false });
    (async () => {
      try {
        const response = await base44.functions.invoke("getPublishedPictureBooks", { slug });
        if (cancelled) return;
        setState({ loading: false, book: response.data?.book || null, failed: false });
      } catch (error) {
        if (cancelled) return;
        setState({ loading: false, book: null, failed: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const book = state.book;
  const seo = book
    ? {
        title: `${displayTitle(book.title)} — read along`,
        description: book.description || `Read ${displayTitle(book.title)} along with the words, then print the guide.`,
        path: `/picture-books/${book.slug}`,
      }
    : { title: "Picture book", path: `/picture-books/${slug}` };

  const readAlong = book?.files?.read_along_page;
  const guide = book?.files?.parents_teachers_guide;

  return (
    <PageShell seo={seo}>
      <div className="container-pad py-8 md:py-12">
        <Link
          to="/picture-books"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All picture books
        </Link>

        {state.loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" /> Opening the book…
          </div>
        ) : !book ? (
          <div className="mt-8 rounded-3xl border border-dashed border-border bg-card p-10 text-center">
            <h1 className="font-display text-2xl font-extrabold text-foreground">
              {state.failed ? "This book could not be opened" : "This picture book is not available"}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              It may not be published yet. Every live title is listed on the picture books shelf.
            </p>
            <Link
              to="/picture-books"
              className="mt-5 inline-flex items-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              See the picture books
            </Link>
          </div>
        ) : (
          <>
            <header className="mt-6 grid gap-8 md:grid-cols-[16rem,1fr] md:items-start">
              <div className="overflow-hidden rounded-3xl border border-border bg-muted soft-shadow">
                <div className="aspect-[3/4] w-full">
                  {book.cover_image_url ? (
                    <Image
                      src={book.cover_image_url}
                      alt={`Front cover of ${displayTitle(book.title)}`}
                      fittingType="fill"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
                      Cover coming soon
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Book {book.book_number}
                  </span>
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                    Version 2 · Live
                  </span>
                </div>
                <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight text-foreground md:text-4xl">
                  {displayTitle(book.title)}
                </h1>
                {book.description ? (
                  <p className="mt-3 max-w-2xl text-muted-foreground">{book.description}</p>
                ) : null}
                {book.published_at ? (
                  <p className="mt-3 text-sm text-muted-foreground">Published {formatDay(book.published_at)}</p>
                ) : null}

                <div className="mt-6 flex flex-wrap gap-3">
                  {readAlong ? (
                    <a
                      href={readAlong}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" /> Open the read-along
                    </a>
                  ) : null}
                  {guide ? (
                    <a
                      href={guide}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" /> Parents &amp; teachers guide
                    </a>
                  ) : null}
                </div>
              </div>
            </header>

            {readAlong ? (
              <section className="mt-8">
                <div className="overflow-hidden rounded-3xl border border-border bg-card soft-shadow">
                  <iframe
                    src={readAlong}
                    title={`Read-along edition of ${displayTitle(book.title)}`}
                    className="h-[70vh] w-full bg-white"
                    loading="lazy"
                    allow="fullscreen"
                  />
                </div>
                <a
                  href={readAlong}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" /> Read it in a full window
                </a>
              </section>
            ) : (
              <p className="mt-8 rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
                The read-along edition of this title is being finished. The guide above is ready to read now.
              </p>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}