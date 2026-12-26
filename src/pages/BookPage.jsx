import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookHeroPanel from "@/components/books/BookHeroPanel";
import BookEditionLinks from "@/components/books/BookEditionLinks";
import PrintableInside from "@/components/books/PrintableInside";
import PrintablePaperback from "@/components/books/PrintablePaperback";
import BookInfoTabs from "@/components/books/BookInfoTabs";
import BookTeacherStandards from "@/components/books/BookTeacherStandards";
import BookProductDetails from "@/components/books/BookProductDetails";
import ComingSoonPanel from "@/components/books/ComingSoonPanel";
import BookQrCard from "@/components/books/BookQrCard";
import TrackerPackCard from "@/components/books/TrackerPackCard";
import BookRail from "@/components/books/BookRail";
import CollectionMembers from "@/components/books/CollectionMembers";
import AuthorSpotlight from "@/components/books/AuthorSpotlight";
import NovelAuthorBio from "@/components/books/NovelAuthorBio";
import MoreInSeries from "@/components/books/MoreInSeries";
import SeriesNavBar from "@/components/books/SeriesNavBar";
import RelatedPrintables from "@/components/books/RelatedPrintables";
import BookParts from "@/components/books/BookParts";
import BookPriceBlock from "@/components/books/BookPriceBlock";
import { digitalEditionPath } from "@/lib/digitalEdition";
import NewsletterBar from "@/components/newsletter/NewsletterBar";
import AmazonPaperbackLine from "@/components/books/AmazonPaperbackLine";
import GiftBookButton from "@/components/books/GiftBookButton";
import ReadAlongAccess from "@/components/shared/ReadAlongAccess";
import TotaEditions from "@/components/books/TotaEditions";
import OfflineBookButton from "@/components/pwa/OfflineBookButton";
import ClassroomModeLink from "@/components/shared/ClassroomModeLink";
import BookLanguageSwitch from "@/components/books/BookLanguageSwitch";
import ThoughtForTheDay from "@/components/books/ThoughtForTheDay";
import AffirmationGallery from "@/components/books/AffirmationGallery";
import BookLanguageToggle from "@/components/books/BookLanguageToggle";
import SpanishEditionBadge from "@/components/books/SpanishEditionBadge";
import { useAuth } from "@/lib/AuthContext";
import BookReviews from "@/components/books/BookReviews";
import ColoringBookFeedback from "@/components/books/ColoringBookFeedback";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import BookGuideLinks from "@/components/books/BookGuideLinks";
import PrintAndPlayPanel from "@/components/books/PrintAndPlayPanel";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";
import PrintableSamplePages from "@/components/books/PrintableSamplePages";
import { hasText } from "@/lib/homeUtils";
import { themeTags } from "@/lib/bookFilters";
import { editionWorkKey } from "@/lib/bookEditions";
import { applyDocumentLanguage, readSiteLanguage } from "@/lib/siteLanguage";
import useBookSeries from "@/hooks/useBookSeries";
import { recordAgeRange } from "@/lib/ageBands";
import { recordView } from "@/lib/recommendations";
import { authorProfile } from "@/lib/authors";
import { isActivityType, isNovel, isPrintableType } from "@/lib/bookType";
import { canonicalSlug, isArchivedDuplicate, withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { pickPublishedBook } from "@/lib/publishedBookLookup";
import { setHreflang } from "@/lib/seo";
import BookHead from "@/components/seo/BookHead";
import NotFoundMeta from "@/components/seo/NotFoundMeta";
import FictionLock from "@/components/books/FictionLock";
import { isRestrictedBook, readFictionUnlock, withoutRestrictedBooks } from "@/lib/restrictedBooks";
import { isTeluguAdultHealthBook } from "@/lib/adultHealthGuide";
import { isTotaBook } from "@/lib/totaEditions";
import { bookDescriptionText } from "@/lib/suppliedBookDescriptions";
import { displayTitle } from "@/lib/displayTitle";

// The age band a book advertises, as two numbers, read through the one shared
// age helper so every page agrees. Null when the record carries no age at all.
const ageBounds = recordAgeRange;

// Three related titles for the foot of the page: the same age band first, then
// shared themes. A book with neither adds nothing rather than an unrelated row.
function relatedBooks(book, others) {
  const tags = themeTags(book);
  const ages = ageBounds(book);
  return others
    .map((candidate) => {
      const candidateAges = ageBounds(candidate);
      const sameAge =
        !!ages && !!candidateAges && ages[0] <= candidateAges[1] && candidateAges[0] <= ages[1];
      const shared = themeTags(candidate).filter((tag) => tags.includes(tag)).length;
      return { book: candidate, score: (sameAge ? 3 : 0) + shared };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.book);
}

// Public book page at /books/{slug} (falls back to the record id) — the
// canonical address for every title. Read-along access itself stays gated
// server-side by the existing reader flow.
export default function BookPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { user } = useAuth();
  const [status, setStatus] = useState("loading");
  const [book, setBook] = useState(null);
  // A book reached by its record id is moved to its slug address, so every
  // title has exactly one readable URL; books with no slug stay on the id.
  const [redirectTo, setRedirectTo] = useState(null);
  const { seriesRow, seriesOrder, storyCount, hasMore: seriesHasMore,
    loading: seriesLoading, loadMore: loadMoreSeries } = useBookSeries(book);
  const [related, setRelated] = useState([]);
  // The author's other titles, shown in the spotlight under the description.
  const [authorTitles, setAuthorTitles] = useState([]);
  // The other published editions of this same story (English, Telugu, …).
  const [editions, setEditions] = useState([]);
  const { pending: checkoutPending } = useCheckoutReturn();
  // A fiction novel stays locked until a grown-up passes the age check on this
  // device. None of the book's own panels render behind the lock.
  const [fictionOk, setFictionOk] = useState(readFictionUnlock);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      let found = null;
      const bySlug = await base44.entities.Book.filter({ slug }, null, 10).catch(() => []);
      found = pickPublishedBook(bySlug);
      if (!found) found = await base44.entities.Book.get(slug).catch(() => null);
      if (cancelled) return;
      if (!found || !found.isPublished) {
        setStatus("notfound");
        return;
      }
      // An archived copy stays published but is never the book's own address: a
      // link to it leads to the record it duplicates, so nothing dead-ends.
      if (isArchivedDuplicate(found)) {
        setRedirectTo(`/books/${canonicalSlug(found.slug)}`);
        return;
      }
      setBook(found);
      setStatus("found");
      recordView("Book", found.id, found.themes);
      if (found.slug && found.slug !== slug) setRedirectTo(`/books/${found.slug}`);

      // Record the book view on the page families actually open (/books/{slug}).
      // Same event name and properties as the old id-based page, so the existing
      // analytics card keeps counting one stream of views.
      try {
        base44.analytics?.track({
          eventName: "book_view",
          properties: { book_id: found.id, title: found.title, category: found.category || "" },
        });
      } catch {}

      // A book's own address is canonical for its edition. A Telugu edition
      // announces itself as Telugu (never as an English or Spanish alternate);
      // a book with a Spanish view announces both versions plus x-default.
      const enPath = `/books/${found.slug || found.id}`;
      const bookLanguageCode = String(found.language || "en").slice(0, 2).toLowerCase();
      const alternates = [];
      if (bookLanguageCode !== "en") {
        alternates.push({ hreflang: bookLanguageCode, href: enPath });
      }
      if (found.hasSpanishEdition) {
        alternates.push({ hreflang: "en", href: enPath });
        alternates.push({ hreflang: "es", href: `/es/${found.slug || found.id}` });
      }
      if (alternates.length > 0) {
        alternates.push({ hreflang: "x-default", href: enPath });
      }
      setHreflang(alternates);
      // A Telugu page is read aloud in Telugu, so the document says so for
      // screen readers; the site's own language is put back on the way out. An
      // English book leaves the visitor's chosen interface language alone.
      if (bookLanguageCode !== "en") applyDocumentLanguage(bookLanguageCode);

      // Printable pages do not need the story recommendation/author catalog.
      // Their series is loaded independently by its own server-side query.
      if (isPrintableType(found)) return;
      const published = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []);
      if (cancelled) return;
      // Archived copies never reach a shelf, a series order or a related row.
      const all = withoutArchivedDuplicates(published);
      // A children's book page never recommends an adult title. The adult book
      // page may still show the adult books beside it.
      const others = (isRestrictedBook(found) ? all : withoutRestrictedBooks(all)).filter((b) => b.id !== found.id);
      setRelated(relatedBooks(found, others));
      // The author's other titles for the spotlight: the same shelf first (a
      // chapter-book reader is shown chapter books), then anything else they
      // wrote. Bundles are left out — they only point at their member books.
      const sameAuthor = String(found.author || "").trim().toLowerCase();
      const byAuthor = sameAuthor
        ? others.filter(
            (b) =>
              String(b.author || "").trim().toLowerCase() === sameAuthor &&
              b.category !== "Book Collection"
          )
        : [];
      setAuthorTitles(
        [
          ...byAuthor.filter((b) => b.category === found.category),
          ...byAuthor.filter((b) => b.category !== found.category),
        ].slice(0, 4)
      );
      // Editions of one story share an address up to their language word, so
      // every published version of this work can be offered beside this one.
      // An edition addressed under its own title names its work in
      // bookEditions, so it is offered beside the original all the same.
      const work = editionWorkKey(found);
      setEditions(work ? [found, ...(others || [])].filter((b) => editionWorkKey(b) === work) : []);
    })();
    return () => {
      cancelled = true;
      setHreflang([]);
      applyDocumentLanguage(readSiteLanguage());
    };
  }, [slug]);

  if (redirectTo) return <Navigate to={redirectTo} replace />;
  if (settingLoading || status === "loading") return <PageLoader />;

  if (book && (isRestrictedBook(book) || isTeluguAdultHealthBook(book)) && !fictionOk) {
    return (
      <PageShell setting={setting}>
        <FictionLock book={book} onUnlock={() => setFictionOk(true)} />
      </PageShell>
    );
  }

  const tags = book ? themeTags(book) : [];
  const description = book ? bookDescriptionText(book) : "";
  // A Coloring Book or an Activity/Workbook is a printable book: it gets the
  // printable page — Download PDF, Print, printing help, page count, ages, what
  // is inside and the pages themselves — and none of the story furniture.
  const coloring = isPrintableType(book);
  const activity = book ? isActivityType(book) : false;
  // Only a Coloring Book takes the coloring feedback card: its form is the one
  // open write path for that feedback, and it checks the category itself.
  const isColoringBook =
    String(book?.category || "").trim().toLowerCase() === "coloring book";
  // Announced but not yet on sale: no price, no buy button, no reader.
  const comingSoon = book ? book.coming_soon === true : false;
  // No retail listing on the record: the Digital price then carries the site's
  // own edition, and says so.
  const noRetailListing =
    !String(book?.amazon_url || "").trim() && !String(book?.kindle_url || "").trim();
  const seriesPath = seriesRow ? `/series/${seriesRow.slug || seriesRow.id}` : null;
  const author = book ? authorProfile(book.author) : null;

  return (
    <PageShell setting={setting}>
      {/* The book's own title, description, canonical, share card and schema —
          rewritten whenever another book opens, so nothing is left behind. */}
      <BookHead book={book} />
      <article className="container-pad mx-auto max-w-pad py-10">
        {/* English / తెలుగు, pinned to the top of the page for the four titles
            the catalogue holds in both languages. */}
        <BookLanguageToggle book={book} />

        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6 flex-wrap">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/books" className="hover:text-primary">
            Library
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{displayTitle(book?.title)}</span>
        </nav>

        {status === "notfound" || !book ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <NotFoundMeta
              title="Book not found"
              description="This title is no longer on the site. Browse the children's book library for a story to read next."
            />
            <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
            <Link to="/books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to the library
            </Link>
          </div>
        ) : (
          <>
            {/* One book carries a "Thought for the day" under its description: the
                English edition of Life of Positive Thinking and Growth. The card
                itself decides, so no other title shows it. */}
            <BookHeroPanel
              key={book.id}
              book={book}
              editions={editions}
              afterDescription={<ThoughtForTheDay book={book} />}
              actions={
                !coloring && !comingSoon ? (
                  <ReadAlongAccess book={book} pending={checkoutPending} />
                ) : null
              }
              seriesOrder={seriesOrder}
              seriesTotal={storyCount}
            />

            {coloring ? (
              <>
                {/* A Coloring Book or an Activity/Workbook page shows the
                    printable facts and nothing else: the paperback edition for an
                    activity workbook, how many pages there are, who they are for,
                    and the pages themselves (under the Download and Print
                    buttons). No reader, no narration, no values, vocabulary or
                    thinking questions, no sample pages, no placeholder text. */}
                {activity && <PrintablePaperback book={book} />}
                <PrintableInside book={book} />
                {/* The same three sample pages a story shows: three thumbnails,
                    a look-inside panel and a three-page PDF preview. */}
                <PrintableSamplePages book={book} className="mt-8" />
                {/* The printable sheets published for this book, each with its
                    own download. */}
                <RelatedPrintables bookId={book.id} />
                {/* The book PDF and any guide, in one panel under the download
                    buttons. Empty rows are never shown. */}
                <PrintAndPlayPanel book={book} className="mt-8" />
                <MoreInSeries
                  books={seriesOrder}
                  currentBookId={book.id}
                  seriesName={seriesRow?.name}
                  seriesPath={seriesPath}
                  storyCount={storyCount}
                  hasMore={seriesHasMore}
                  loading={seriesLoading}
                  onLoadMore={loadMoreSeries}
                />
                <SeriesNavBar
                  books={seriesOrder}
                  currentBookId={book.id}
                  seriesName={seriesRow?.name}
                  seriesPath={seriesPath}
                  total={storyCount}
                />
                <div className="mt-8">
                  <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                    <ArrowLeft className="w-4 h-4" /> Back to the library
                  </Link>
                </div>
              </>
            ) : (
              <>
            <div className="mt-3">
              <ReadingLevelBadge book={book} />
            </div>

            {book.hasSpanishEdition && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <BookLanguageSwitch slug={book.slug || book.id} language="en" />
                <SpanishEditionBadge book={book} isAdmin={user?.role === "admin"} />
              </div>
            )}

            <div className="mt-4">
              {seriesRow && seriesPath ? (
                <Link
                  to={seriesPath}
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary hover:underline"
                >
                  <Layers className="w-4 h-4" /> Part of the {seriesRow.name} series
                </Link>
              ) : null}
            </div>

            {!coloring && !comingSoon && (
              <details className="mt-4 rounded-2xl border border-border bg-card p-4">
                <summary className="min-h-[44px] cursor-pointer font-semibold text-foreground">More</summary>
                <div className="mt-3 flex flex-col gap-3">
                  <BookPriceBlock
                    book={book}
                    compact
                    digitalHref={digitalEditionPath(book)}
                    digitalLabel={noRetailListing ? "Digital edition on this site" : ""}
                  />
                  <BookEditionLinks book={book} />
                  <GiftBookButton book={book} />
                  <OfflineBookButton book={book} />
                  <ClassroomModeLink bookId={book.id} />
                  <PrintAndPlayPanel book={book} />
                  <Link to="/read-for-me" className="text-sm font-semibold text-primary hover:underline">
                    What is a Read for Me edition?
                  </Link>
                </div>
              </details>
            )}

            {/* An Ask Tota book also offers its two editions and the free guide
                for grown-ups, directly below the standard access gate. */}
            {!coloring && !comingSoon && isTotaBook(book) && (
              <div className="mt-4">
                <TotaEditions book={book} />
              </div>
            )}

            {comingSoon ? (
              <ComingSoonPanel book={book} />
            ) : (
              <AmazonPaperbackLine book={book} className="mt-4 max-w-xl" />
            )}

            {/* The QR code printed inside the book, and the free tracker pack
                (hidden until its PDF is on the record). */}
            {(book.public_qr || String(book.tracker_pack_url || "").trim()) && (
              <div className="mt-6 flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-stretch">
                {book.public_qr && <BookQrCard book={book} />}
                <TrackerPackCard book={book} />
              </div>
            )}

            {/* A coloring or activity page already shows its printable facts and
                samples above. BookProductDetails repeats that strip for printables. */}
            {!coloring && <BookProductDetails book={book} />}

            {/* The Parents and Teachers Guide for this book, when one exists. */}
            <BookGuideLinks bookId={book.id} />

            {hasText(description) && (
              <section className="mt-12 max-w-3xl">
                <h2 className="text-2xl font-extrabold text-foreground mb-4">
                  About this book
                </h2>
                <p className="text-foreground/80 leading-relaxed text-lg whitespace-pre-line">{description}</p>
              </section>
            )}

            {/* A collection sold in parts: each part's own cover, contents,
                page count and PDF, under the description. Renders nothing when
                the record has no parts. */}
            <BookParts parts={book.parts} book={book} />

            {/* A Book Collection lists the stories it contains, in its own
                reading order, straight under the description. */}
            <CollectionMembers book={book} />

            {/* The book's own affirmations as a wall of parchment cards, under
                the description. Only the one book carries them. */}
            <AffirmationGallery book={book} />

            {/* A novel introduces its author first, in full; the spotlight below
                then lists the rest of their shelf. */}
            {isNovel(book) && <NovelAuthorBio profile={author} />}

            {/* Who wrote this book, and the rest of their shelf. */}
            <AuthorSpotlight profile={author} titles={authorTitles} />

            <BookInfoTabs book={book} />

            {/* Teaching standards, the printable lesson plan and, for a verified
                teacher, setting this book for a class. */}
            <BookTeacherStandards bookId={book.id} />

            <RelatedPrintables bookId={book.id} />

            <MoreInSeries
              books={seriesOrder}
              currentBookId={book.id}
              seriesName={seriesRow?.name}
              seriesPath={seriesPath}
              storyCount={storyCount}
              hasMore={seriesHasMore}
              loading={seriesLoading}
              onLoadMore={loadMoreSeries}
            />

            <BookRail
              title="More books like this"
              books={related}
              viewAllTo={tags.length ? `/books?theme=${tags[0]}` : "/books"}
            />

            {/* A coloring book has no star reviews, so it gets its own simple
                card: a rating and a short note about the pages a child loved. */}
            {isColoringBook && <ColoringBookFeedback book={book} />}

            <BookReviews book={book} />

            {/* A reader who has reached the end of a book is the right person to
                hear about the next one. */}
            <NewsletterBar source="book-end" className="mt-12" />

            <SeriesNavBar
              books={seriesOrder}
              currentBookId={book.id}
              seriesName={seriesRow?.name}
              seriesPath={seriesPath}
              total={storyCount}
            />

            <div className="mt-8">
              <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to the library
              </Link>
            </div>
              </>
            )}
          </>
        )}
      </article>
    </PageShell>
  );
}