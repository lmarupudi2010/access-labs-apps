import React, { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PictureBookCard from "@/components/picturebooks/PictureBookCard";
import ShelfFilterBar from "@/components/shared/ShelfFilterBar";
import { base44 } from "@/api/base44Client";

const SEO = {
  title: "Picture Books — read along and print the guide",
  description:
    "Read our picture books along with the words, then print the parents and teachers guide for each title.",
  path: "/picture-books",
};

// The categories the shelf can be narrowed to: the whole shelf, or the titles
// that carry a given edition. Each one is read from the book's own files, so a
// category never promises something the title does not have.
const CATEGORIES = [
  { value: "all", label: "All picture books" },
  { value: "read-along", label: "Read along" },
  { value: "guide", label: "Parents & teachers guide" },
  { value: "complete", label: "Complete book" },
];

function inCategory(book, category) {
  if (category === "read-along") return Boolean(book.files?.read_along_page);
  if (category === "guide") return Boolean(book.files?.parents_teachers_guide);
  if (category === "complete") return Boolean(book.files?.complete_book_pdf);
  return true;
}

// The public picture-book shelf: only titles whose Version 2 is published and
// unlocked, served by getPublishedPictureBooks so no draft ever reaches a reader.
export default function PictureBooks() {
  const [state, setState] = useState({ loading: true, error: "", books: [] });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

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

  const categoryOptions = useMemo(() => {
    const books = state.books;
    return CATEGORIES.map((option) => ({
      ...option,
      count:
        option.value === "all"
          ? books.length
          : books.filter((book) => inCategory(book, option.value)).length,
    })).filter((option) => option.value === "all" || option.count > 0);
  }, [state.books]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.books.filter((book) => {
      if (!inCategory(book, category)) return false;
      if (!q) return true;
      return [book.title, book.book_number, book.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [state.books, query, category]);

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
          <>
            <ShelfFilterBar
              query={query}
              onQueryChange={setQuery}
              placeholder="Search by title or book number…"
              ariaLabel="Search the picture books"
              options={categoryOptions}
              value={category}
              onChange={setCategory}
            />
            {filtered.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
                <h2 className="font-display text-xl font-extrabold text-foreground">No picture books match</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                  Try another word, or clear the search.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold transition-colors hover:border-primary"
                >
                  Clear search and filters
                </button>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((book) => (
                  <PictureBookCard key={book.id} book={book} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </PageShell>
  );
}