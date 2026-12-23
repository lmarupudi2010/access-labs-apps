import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Search, Sparkles } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useLibraryIndex from "@/hooks/useLibraryIndex";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LoadError from "@/components/shared/LoadError";
import BookTile from "@/components/books/BookTile";
import { bandForLowestAge } from "@/lib/ageBands";
import { filterByTerm } from "@/lib/searchCatalog";
import { childrenShelfBooks } from "@/lib/childrenShelf";

const SEO = {
  title: "Children's shelf, ages 3 to 12",
  description:
    "Our children's shelf: picture books, chapter books, read-along stories and coloring books for ages 3 to 12. Every title here is written for children.",
  path: "/childrens-books",
};

// The age chips narrow the shelf within its own range. There is deliberately no
// teen chip: a 13+ title is not on this shelf at all.
const BANDS = [
  { key: "all", label: "All ages 3–12" },
  { key: "3-5", label: "Ages 3–5" },
  { key: "6-8", label: "Ages 6–8" },
  { key: "9-12", label: "Ages 9–12" },
];

// The shelf holds hundreds of titles, so it shows a screenful at a time rather
// than every card at once.
const PAGE_SIZE = 24;

// The children's shelf at /childrens-books. Every book on it is a published
// title whose own age sits within 3 to 12, so a child browsing here never meets
// a teen or adult title. Search and the age chips only ever look inside that
// same list.
export default function ChildrenShelf() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { books, loading, error, retry } = useLibraryIndex();
  const [term, setTerm] = useState("");
  const [band, setBand] = useState("all");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const shelf = useMemo(() => childrenShelfBooks(books), [books]);

  const shown = useMemo(() => {
    const byBand = band === "all" ? shelf : shelf.filter((book) => bandForLowestAge(book) === band);
    return String(term).trim() ? filterByTerm("book", byBand, term) : byBand;
  }, [shelf, band, term]);

  // A new search or a new age chip starts the list again from the top.
  useEffect(() => setVisible(PAGE_SIZE), [term, band]);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting} seo={SEO}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">
            Library
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Children&rsquo;s shelf</span>
        </nav>

        <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
            <Sparkles className="w-3.5 h-3.5" /> Ages 3&ndash;12
          </span>
          <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
            The children&rsquo;s shelf
          </h1>
          <p className="mt-4 text-foreground/80 leading-relaxed max-w-2xl">
            Stories, read-along books and coloring books written for children aged 3 to 12. Only
            titles for children are gathered here, so a child can browse on their own.
          </p>
          <p className="mt-3 text-sm font-semibold text-muted-foreground">
            {error ? "This shelf didn't load. Try again." : `${shelf.length} books for ages 3–12`}
          </p>
        </header>

        <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <label className="relative flex-1 md:max-w-md">
            <span className="sr-only">Search the children&rsquo;s shelf</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search this shelf by title, character or theme"
              className="h-12 w-full rounded-xl border border-border bg-card pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Age on the children's shelf">
            {BANDS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={band === option.key}
                onClick={() => setBand(option.key)}
                className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                  band === option.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/40"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="mt-10">
            <LoadError noun="books" onRetry={retry} />
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
            {shelf.length === 0
              ? "No children's books are published yet. Browse the library to meet each story on its own."
              : "Nothing on the children's shelf matches that. Try another word, or choose All ages 3–12."}
          </div>
        ) : (
          <>
            <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {shown.slice(0, visible).map((book) => (
                <BookTile key={book.id} book={book} />
              ))}
            </div>
            {shown.length > visible && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setVisible((count) => count + PAGE_SIZE)}
                  className="inline-flex h-12 items-center rounded-xl border border-border bg-card px-6 font-semibold text-foreground hover:border-primary/40"
                >
                  Show more books
                </button>
              </div>
            )}
          </>
        )}

        <div className="mt-12">
          <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
            Browse the whole library
          </Link>
        </div>
      </div>
    </PageShell>
  );
}