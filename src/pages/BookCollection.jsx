import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, ChevronRight } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LoadError from "@/components/shared/LoadError";
import BookTile from "@/components/books/BookTile";
import useLibraryIndex from "@/hooks/useLibraryIndex";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageNotFound from "@/lib/PageNotFound";
import { hasText } from "@/lib/homeUtils";
import { ageRangeLabel } from "@/lib/seo";
import { authorCreditName } from "@/lib/authors";
import { BOOK_COLLECTIONS, booksInCollection, collectionBySlug } from "@/lib/bookCollections";
import FictionLock from "@/components/books/FictionLock";
import {
  RESTRICTED_SECTIONS,
  isAdultSectionBook,
  readFictionUnlock,
  withoutRestrictedBooks,
} from "@/lib/restrictedBooks";
import {
  HEALTH_GUIDE_PATH,
  TELUGU_HEALTH_TITLE,
  withoutTeluguAdultHealth,
} from "@/lib/adultHealthGuide";
import { base44 } from "@/api/base44Client";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";

// One category of the library on its own address (/collections/picture-books),
// with the same live grid the library shows. It carries its own title,
// description and canonical, so the category can be found and shared on its own.
export default function BookCollection() {
  const { slug } = useParams();
  const collection = collectionBySlug(slug);
  const { setting, loading: settingLoading } = useSiteSetting();
  const { books, loading, error, retry } = useLibraryIndex();
  const [adultBooks, setAdultBooks] = useState([]);
  const [adultLoading, setAdultLoading] = useState(collection?.slug === "ages-13-plus");

  // The adult section asks a grown-up to confirm their age before any of its
  // books are listed. The children's index does not carry those titles.
  const [fictionOk, setFictionOk] = useState(readFictionUnlock);

  React.useEffect(() => {
    if (collection?.slug !== "ages-13-plus") {
      setAdultLoading(false);
      return undefined;
    }
    let cancelled = false;
    setAdultLoading(true);
    (async () => {
      const loaded = [];
      let cursor;
      do {
        const page = await base44.entities.Book.filter(
          { isPublished: true },
          { sort: "title", limit: 200, ...(cursor ? { cursor } : {}) }
        ).catch(() => null);
        const rows = Array.isArray(page) ? page : page?.items || [];
        loaded.push(...rows);
        cursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
        if (!rows.length) break;
      } while (cursor);
      if (cancelled) return;
      setAdultBooks(withoutArchivedDuplicates(loaded).filter(isAdultSectionBook));
      setAdultLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [collection?.slug]);

  // Children's collections never list an adult title. The adult section lists
  // the adult books, including the Telugu health book.
  const items = useMemo(() => {
    if (collection?.slug === "ages-13-plus") return adultBooks;
    const list = booksInCollection(books, collection);
    return withoutTeluguAdultHealth(withoutRestrictedBooks(list));
  }, [books, collection, adultBooks]);

  if (!collection) return <PageNotFound />;
  if (settingLoading || loading || adultLoading) return <PageLoader />;
  if (error) return <LoadError noun="category" onRetry={retry} />;

  if (RESTRICTED_SECTIONS.includes(collection.slug) && !fictionOk) {
    return (
      <PageShell setting={setting}>
        <FictionLock section={collection.label} onUnlock={() => setFictionOk(true)} />
      </PageShell>
    );
  }

  const others = BOOK_COLLECTIONS.filter((entry) => entry.slug !== collection.slug);
  // The shelf's share card uses the first cover it holds, and its schema lists
  // the books themselves — name, author, age band and cover, never a price.
  const coverBook = items.find((book) => hasText(book.coverImageUrl));

  return (
    <PageShell
      setting={setting}
      seo={{
        title: collection.title,
        description: collection.description,
        path: `/collections/${collection.slug}`,
        image: coverBook?.coverImageUrl,
        jsonLd: collectionJsonLd(collection, items),
      }}
    >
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
          <span className="text-foreground font-medium">{collection.label}</span>
        </nav>

        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">{collection.label}</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">{collection.description}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {items.length} {items.length === 1 ? "book" : "books"}
        </p>
        {collection.slug === "ages-13-plus" && (
          <p className="mt-3 text-sm">
            <Link to="/health-guide" className="font-semibold text-primary hover:underline">
              Open the Complete Health and Fitness Guide
            </Link>
          </p>
        )}

        {collection.slug === "ages-13-plus" && (
          <Link
            to={HEALTH_GUIDE_PATH}
            className="mt-6 flex items-center justify-between rounded-2xl border border-border bg-card px-5 py-4 hover:border-primary/40"
          >
            <span>
              <span className="block text-xs font-bold uppercase tracking-wide text-muted-foreground">Ages 18+</span>
              <span className="mt-1 block font-bold text-foreground">{TELUGU_HEALTH_TITLE}</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Adult health guide in Telugu. Opens after a grown-up confirms their age.
              </span>
            </span>
            <ChevronRight className="h-5 w-5 text-primary" />
          </Link>
        )}

        {items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <BookOpen className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-muted-foreground mb-4">No books are listed in this category yet.</p>
            <Link
              to="/books"
              className="inline-flex px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse the whole library
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((book) => (
              <BookTile key={book.id} book={book} />
            ))}
          </div>
        )}

        <section className="mt-14 border-t border-border pt-8">
          <h2 className="text-lg font-extrabold text-foreground">More ways to browse</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/books"
              className="px-4 py-2 rounded-full border border-border bg-card text-sm font-semibold hover:border-primary hover:text-primary transition-colors"
            >
              All books
            </Link>
            {others.map((entry) => (
              <Link
                key={entry.slug}
                to={`/collections/${entry.slug}`}
                className="px-4 py-2 rounded-full border border-border bg-card text-sm font-semibold hover:border-primary hover:text-primary transition-colors"
              >
                {entry.label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

// The books on this shelf as schema.org Book nodes: name, author, cover and the
// age band the record carries. No price and no rating is published here.
function collectionJsonLd(collection, books) {
  const list = (books || []).slice(0, 24);
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: collection?.title || collection?.label || "Books",
    numberOfItems: list.length,
    itemListElement: list.map((book, index) => {
      const ages = ageRangeLabel(book).replace(/\u2013/g, "-");
      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Book",
          name: book.title,
          ...(authorCreditName(book.author) ? { author: { "@type": "Person", name: authorCreditName(book.author) } } : {}),
          ...(book.coverImageUrl ? { image: book.coverImageUrl } : {}),
          ...(ages ? { audience: { "@type": "PeopleAudience", typicalAgeRange: ages } } : {}),
        },
      };
    }),
  };
}