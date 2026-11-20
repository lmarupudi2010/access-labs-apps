import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Crown, Library as LibraryIcon, CheckCircle2, Headphones, Wand2, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LibraryBookCard from "@/components/library/LibraryBookCard";
import UpNextRow from "@/components/upnext/UpNextRow";
import OfflineDownloadsPanel from "@/components/pwa/OfflineDownloadsPanel";
import SavedBooksSection from "@/components/library/SavedBooksSection";
import ReadHistorySection from "@/components/library/ReadHistorySection";
import ReadBooksShelf from "@/components/library/ReadBooksShelf";
import DownloadHistorySection from "@/components/library/DownloadHistorySection";
import { listProfiles, pickActiveProfile } from "@/lib/readerProfiles";
import { mergeProgress } from "@/lib/readerProgress";
import useFavourites from "@/hooks/useFavourites";

// Signed-in reader's library: Continue Reading, My Books (purchases),
// Completed, and Available Through Subscription. Purchases stay visible
// forever; subscription books show unavailable if the subscription lapses.
export default function Library() {
  const { isAuthenticated, user } = useAuth();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [data, setData] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const activeProfile = pickActiveProfile(profiles);
  const { isSaved, toggle, busyId } = useFavourites(activeProfile?.id);

  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    listProfiles()
      .then((items) => alive && setProfiles(items))
      .catch(() => alive && setProfiles([]));
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    (async () => {
      try {
        const [books, progress, entitlements, subs, finished] = await Promise.all([
          base44.entities.Book.filter({ isPublished: true }),
          base44.entities.ReadingProgress.filter({}),
          base44.entities.BookEntitlement.filter({ status: "active" }),
          base44.entities.UserSubscription.filter({}),
          base44.entities.FinishedBook.filter({}),
        ]);
        if (cancelled) return;
        setData({ books, progress, entitlements, subs, finished });
      } catch {
        if (!cancelled) setData({ books: [], progress: [], entitlements: [], subs: [], finished: [] });
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  if (settingLoading || (!data && isAuthenticated)) return <PageLoader />;

  if (!isAuthenticated) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-pad py-10">
          <div className="max-w-xl mx-auto text-center py-6">
            <LibraryIcon className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" strokeWidth={1.5} />
            <h1 className="text-2xl font-extrabold text-foreground">Your library</h1>
            <p className="mt-2 text-muted-foreground">Sign in to see your books, progress, and subscription.</p>
            <Link to="/login" className="mt-6 inline-flex px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
              Sign in
            </Link>
          </div>
          {/* Books kept on this device open with no connection, signed in or not. */}
          <OfflineDownloadsPanel />
        </div>
      </PageShell>
    );
  }

  const byId = {};
  for (const b of data.books) byId[b.id] = b;
  // One row per book holding the furthest reading of it, so every book the
  // reader has opened shows the percentage they really reached.
  const progress = mergeProgress(data.progress);
  const progByBook = {};
  for (const p of progress) progByBook[p.bookId] = p;
  const ownedIds = new Set(data.entitlements.filter(e => e.accessType === "purchase").map(e => e.bookId));
  const finishedIds = new Set(data.finished.map(f => f.bookId));
  const completedIds = new Set(
    progress.filter(p => p.completedAt).map(p => p.bookId)
  );
  const now = new Date();
  const hasActiveSub = data.subs.some(
    (s) => s.status === "active" && (!s.currentPeriodEnd || new Date(s.currentPeriodEnd) >= now)
  );

  // Continue Reading: in-progress (not completed).
  const continueReading = Object.values(progByBook)
    .filter((p) => p.completionPct < 100 && !p.completedAt && byId[p.bookId])
    .sort((a, b) => new Date(b.lastReadAt || 0) - new Date(a.lastReadAt || 0))
    .map((p) => ({ book: byId[p.bookId], progress: p }));

  // My Books: purchased (active purchase entitlement), visible forever.
  const myBooks = [...ownedIds]
    .map((id) => byId[id])
    .filter(Boolean)
    .sort((a, b) => a.title.localeCompare(b.title));

  // Completed: finished or completedAt.
  const completedBooks = [...new Set([...finishedIds, ...completedIds])]
    .map((id) => byId[id])
    .filter(Boolean)
    .sort((a, b) => a.title.localeCompare(b.title));

  // Available Through Subscription: subscriptionEligible, not purchased.
  const subAvailable = data.books
    .filter((b) => b.subscriptionEligible !== false && !ownedIds.has(b.id))
    .sort((a, b) => a.title.localeCompare(b.title));

  const Section = ({ title, children, empty }) => (
    <section className="mt-10">
      <h2 className="text-xl font-extrabold text-foreground mb-4">{title}</h2>
      {children || <p className="text-muted-foreground text-sm">{empty}</p>}
    </section>
  );

  const cardFor = (book, opts) => (
    <LibraryBookCard
      key={book.id}
      book={book}
      {...opts}
      favourite={
        activeProfile
          ? { saved: isSaved(book.id), busy: busyId === book.id, onToggle: () => toggle(book.id) }
          : null
      }
    />
  );

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <div className="flex items-center gap-3 mb-2">
          <LibraryIcon className="w-7 h-7 text-primary" />
          <h1 className="text-3xl font-extrabold text-foreground">My Library</h1>
        </div>
        {hasActiveSub && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary mb-6">
            <Crown className="w-4 h-4" /> All Access subscription active
          </p>
        )}

        {/* Books kept on this device — the shelf that still works with no
            connection. */}
        <OfflineDownloadsPanel />

        {/* The first row a child sees: three books picked for them. */}
        <UpNextRow />

        <div className="rounded-2xl border border-accent/40 bg-accent/10 p-5 mb-2 mt-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-foreground flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-accent" /> Narrate your own storybook
            </p>
            <p className="text-sm text-muted-foreground">
              Import a picture book PDF and we’ll read it aloud page by page with a warm voice.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/storybooks"
              className="px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              My Storybooks
            </Link>
            <Link
              to="/addstorybook"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add a storybook
            </Link>
          </div>
        </div>

        <Section title="Continue Reading" empty="No books in progress yet.">
          {continueReading.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {continueReading.map(({ book, progress }) =>
                cardFor(book, {
                  progressPct: Math.max(0, Math.min(100, progress.completionPct || 0)),
                  actionLabel: "Continue Reading",
                  actionTo: `/read-along/${book.id}?page=${Math.max(1, progress.currentPage || 1)}`,
                  actionIcon: BookOpen,
                  canSaveOffline: ownedIds.has(book.id) || hasActiveSub,
                })
              )}
            </div>
          )}
        </Section>

        {/* Every book this reader has opened, each with the progress it reached. */}
        <Section title="Books You've Read">
          <ReadBooksShelf
            progress={progress}
            booksById={byId}
            finishedIds={finishedIds}
          />
        </Section>

        <Section title="Saved Books">
          <SavedBooksSection booksById={byId} canSaveOffline={hasActiveSub} />
        </Section>

        <Section title="Read History">
          <ReadHistorySection
            progress={progress}
            booksById={byId}
            finishedIds={finishedIds}
          />
        </Section>

        <Section title="My Books" empty="You haven't purchased any books yet.">
          {myBooks.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {myBooks.map((book) => {
                const p = progByBook[book.id];
                const done = completedIds.has(book.id) || finishedIds.has(book.id);
                return cardFor(book, {
                  progressPct: p && !done ? Math.max(0, Math.min(100, p.completionPct || 0)) : null,
                  completed: done,
                  actionLabel: done ? "Read Again" : p ? "Continue Reading" : "Read Along",
                  actionTo: `/read-along/${book.id}?page=${done ? 1 : p ? Math.max(1, p.currentPage || 1) : 1}`,
                  actionIcon: done ? CheckCircle2 : p ? BookOpen : Headphones,
                  canSaveOffline: true,
                });
              })}
            </div>
          )}
        </Section>

        <Section title="Completed" empty="Finish a book to see it here.">
          {completedBooks.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {completedBooks.map((book) =>
                cardFor(book, {
                  completed: true,
                  actionLabel: "Read Again",
                  actionTo: `/read-along/${book.id}?page=1`,
                  actionIcon: CheckCircle2,
                  canSaveOffline: ownedIds.has(book.id) || hasActiveSub,
                })
              )}
            </div>
          )}
        </Section>

        <Section title="Download History">
          <DownloadHistorySection userId={user?.id} />
        </Section>

        <Section
          title="Available Through Subscription"
          empty={hasActiveSub ? "You've already purchased or read all subscription books." : "No subscription books available."}
        >
          {subAvailable.length > 0 && (
            <>
              {!hasActiveSub && (
                <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-foreground flex items-center gap-2">
                      <Crown className="w-4 h-4 text-accent" /> All Access subscription
                    </p>
                    <p className="text-sm text-muted-foreground">Unlock every subscription-eligible book for one monthly price.</p>
                  </div>
                  <Link
                    to="/membership"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    <Crown className="w-4 h-4" /> Subscribe
                  </Link>
                </div>
              )}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {subAvailable.map((book) =>
                  cardFor(book, {
                    unavailable: !hasActiveSub,
                    // Subscribe actions choose a plan on the membership page.
                    actionLabel: hasActiveSub ? "Read Along" : "Subscribe to Unlock",
                    actionTo: hasActiveSub ? `/read-along/${book.id}` : "/membership",
                    actionIcon: hasActiveSub ? Headphones : Crown,
                    actionVariant: hasActiveSub ? "primary" : "muted",
                    canSaveOffline: hasActiveSub,
                  })
                )}
              </div>
            </>
          )}
        </Section>
      </div>
    </PageShell>
  );
}