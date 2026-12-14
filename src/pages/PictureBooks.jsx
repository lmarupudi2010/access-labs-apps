import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PictureBookCard from "@/components/picturebooks/PictureBookCard";
import { base44 } from "@/api/base44Client";

const SEO = {
  title: "Picture Books — read along and print the guide",
  description:
    "Read our picture books along with the words, then print the parents and teachers guide for each title.",
  path: "/picture-books",
};

// The public picture-book shelf: only titles whose Version 2 is published and
// unlocked, served by getPublishedPictureBooks so no draft ever reaches a reader.
export default function PictureBooks() {
  const [state, setState] = useState({ loading: true, error: "", books: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await base44.functions.invoke("getPublishedPictureBooks", {});
        if (cancelled) return;
        setState({ loading: false, error: "", books: response.data?.books || [] });
      } catch (error) {
        if (cancelled) return;
        setState({ loading: false, error: "The picture books could not be loaded just now.", books: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageShell seo={SEO}>
      <section className="container-pad pt-10 md:pt-14">
        <span className="inline-flex items-center rounded-full bg-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-foreground">
          Picture books
        </span>
        <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold leading-tight text-foreground md:text-5xl">
          Read along, then talk about it together
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Every title opens as a read-along you can share on screen, with a guide for parents and
          teachers to print and keep.
        </p>
      </section>

      <section className="container-pad py-10 md:py-14">
        {state.loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" /> Loading picture books…
          </div>
        ) : state.error ? (
          <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            {state.error}
          </p>
        ) : state.books.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
            <h2 className="font-display text-xl font-extrabold text-foreground">No picture books are live yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              New titles appear here the moment their Version 2 edition is published.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {state.books.map((book) => (
              <PictureBookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
}