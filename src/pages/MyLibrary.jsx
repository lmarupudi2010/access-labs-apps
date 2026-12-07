import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import MyLibraryRow from "@/components/library/MyLibraryRow";
import DiscussionProgressSection from "@/components/library/DiscussionProgressSection";
import { readLocalProgress, syncLocalProgress } from "@/lib/localProgress";
import { rememberProgressEmail } from "@/lib/readerProgress";
import { applySeo } from "@/lib/seo";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";
import { TOTA_SERIES_NAME } from "@/lib/totaEditions";

// One reading, in the field names the shelf reads. Rows written before this page
// existed carry the reader's older names, so both are understood.
function normalise(row) {
  return {
    book_id: row.book_id || row.bookId || "",
    last_page: row.last_page ?? row.currentPage ?? 1,
    total_pages: row.total_pages ?? 0,
    percent: row.percent ?? row.completionPct ?? 0,
    last_read_at: row.last_read_at || row.lastReadAt || row.created_date || "",
  };
}

// The account's reading and this device's reading of the same book become one
// row, and the furthest reading always wins so the shelf never slips backwards.
function mergeRows(serverRows, localRows) {
  const byBook = new Map();
  [...serverRows, ...localRows].map(normalise).forEach((row) => {
    if (!row.book_id) return;
    const previous = byBook.get(row.book_id);
    if (!previous) {
      byBook.set(row.book_id, row);
      return;
    }
    const further =
      (row.percent || 0) > (previous.percent || 0) ||
      ((row.percent || 0) === (previous.percent || 0) && (row.last_page || 0) >= (previous.last_page || 0));
    if (further) byBook.set(row.book_id, row);
  });
  return [...byBook.values()];
}

// Every book this reader has started, newest first. Signed in, the list comes
// from ReadingProgress (what this device recorded is pushed there first); signed
// out, it comes from this device alone.
export default function MyLibrary() {
  const { isAuthenticated, user } = useAuth();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { t } = useSiteLanguage();
  const [items, setItems] = useState(null);

  useEffect(() => {
    applySeo({
      title: "My Library – reading progress",
      description: "Every book you have started, how far you got, and a button to carry on from the page you left.",
      path: "/my-library",
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let serverRows = [];
      if (isAuthenticated) {
        rememberProgressEmail(user?.email);
        await syncLocalProgress(user?.email).catch(() => {});
        serverRows = (await base44.entities.ReadingProgress.filter({}).catch(() => [])) || [];
      }
      const rows = mergeRows(serverRows, readLocalProgress()).sort((a, b) =>
        String(b.last_read_at).localeCompare(String(a.last_read_at))
      );
      const ids = rows.map((row) => row.book_id);
      const books = ids.length
        ? (await base44.entities.Book.filter({ id: { $in: ids } }).catch(() => [])) || []
        : [];
      const byId = new Map(books.map((book) => [book.id, book]));
      if (cancelled) return;
      setItems(
        rows
          // A title that is not open yet has no reader, so it never sits on the
          // shelf with a progress bar it cannot move.
          .filter((row) => byId.has(row.book_id) && byId.get(row.book_id).coming_soon !== true)
          .map((row) => ({ book: byId.get(row.book_id), progress: row }))
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.email]);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-10">
        <h1 className="text-4xl font-extrabold text-foreground md:text-5xl">{t("My Library")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("Every book you have started, and the page you left it on.")}
        </p>

        {items === null ? (
          <div className="mt-8 space-y-4">
            {[0, 1, 2].map((key) => (
              <div key={key} className="h-40 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" strokeWidth={1.5} />
            <p className="text-muted-foreground">{t("You have not started a book yet.")}</p>
            <Link
              to="/books"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {t("Browse the library")}
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {items.map(({ book, progress }) => (
              <MyLibraryRow key={book.id} book={book} progress={progress} />
            ))}
          </ul>
        )}

        {/* Answers to each book's thinking questions are kept on the reader's
            account, so their progress is here on any device. */}
        {isAuthenticated && <DiscussionProgressSection userId={user?.id} />}

        {/* A shelf worth reaching from here: the newest series, all six books in
            one place, so a family can start the next one without searching. */}
        <section className="mt-10 rounded-2xl border border-border bg-secondary/40 p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-primary">New series</p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">
            {TOTA_SERIES_NAME}
          </h2>
          <p className="mt-2 text-muted-foreground">
            Six science and nature why books with Tota the parrot, for ages 3 to 8. Read for Me or
            Read to Myself, one book for each age.
          </p>
          <Link
            to="/series/ask-tota-but-why"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            See all six books
          </Link>
        </section>
      </div>
    </PageShell>
  );
}