import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import useLibraryIndex from "@/hooks/useLibraryIndex";
import ShelfFilterBar from "@/components/shared/ShelfFilterBar";

const SEO = {
  title: "Picture Books",
  description: "Every published children's picture book, with its own page, sample and read-along when the story is ready.",
  path: "/picture-books",
};

const PAGE_SIZE = 24;

// A children's picture book: the filing label Picture Book, and an age that
// does not reach the teen years. A picture book with no age stays on the shelf.
export function isChildrenPictureBook(book) {
  if (String(book?.category || "").trim() !== "Picture Book") return false;
  const max = Number(book?.age_max);
  if (Number.isFinite(max) && max >= 13) return false;
  return true;
}

// The public picture-book shelf: every published children's picture book, not a
// hand-picked set. The older Version 2 addresses still open their own pages.
export default function PictureBooks() {
  const { books, loading, error } = useLibraryIndex();
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const shelf = useMemo(() => (books || []).filter(isChildrenPictureBook), [books]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return shelf;
    return shelf.filter((book) =>
      [book.title, book.author, book.catalogNumber]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [shelf, query]);

  if (loading) return <PageLoader />;

  return (
    <PageShell seo={SEO}>
      <section className="container-pad pt-10 md:pt-14">
        <h1 className="max-w-3xl font-display text-3xl font-extrabold leading-tight text-foreground md:text-5xl">
          Picture Books
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {error
            ? "The picture books could not be loaded just now."
            : `${filtered.length} published children's picture ${filtered.length === 1 ? "book" : "books"}.`}
        </p>
      </section>

      <section className="container-pad py-10 md:py-14">
        <ShelfFilterBar
          query={query}
          onQueryChange={(value) => {
            setQuery(value);
            setVisible(PAGE_SIZE);
          }}
          placeholder="Search by title…"
          ariaLabel="Search the picture books"
          options={[{ value: "all", label: "All picture books", count: shelf.length }]}
          value="all"
          onChange={() => {}}
        />
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-border bg-card p-10 text-center">
            <h2 className="font-display text-xl font-extrabold text-foreground">No picture books match</h2>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full border border-border bg-card px-5 text-sm font-semibold"
            >
              Clear search
            </button>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.slice(0, visible).map((book) => (
                <BookTile key={book.id} book={book} />
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setVisible((count) => count + PAGE_SIZE)}
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
                >
                  Show more picture books
                </button>
              </div>
            )}
          </>
        )}
        <p className="mt-8 text-sm text-muted-foreground">
          Looking for a chapter book?{" "}
          <Link to="/books?category=Chapter%20Book" className="font-semibold text-primary underline underline-offset-2">
            Open Chapter Books
          </Link>
          .
        </p>
      </section>
    </PageShell>
  );
}
