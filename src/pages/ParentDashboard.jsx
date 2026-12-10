import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Flame,
  Clock,
  Award,
  Calendar,
  ChevronRight,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import SuggestedForYou from "@/components/dashboard/SuggestedForYou";
import ThisWeekCard from "@/components/dashboard/ThisWeekCard";
import HabitLoopCard from "@/components/dashboard/HabitLoopCard";
import PhonicsProgressCard from "@/components/dashboard/PhonicsProgressCard";
import ProfileManager from "@/components/profiles/ProfileManager";
import PlacementCard from "@/components/placement/PlacementCard";
import ReadingCheckStats from "@/components/dashboard/ReadingCheckStats";
import MyPrintables from "@/components/dashboard/MyPrintables";
import ReadingList from "@/components/dashboard/ReadingList";
import AllAccessPanel from "@/components/dashboard/AllAccessPanel";
import { getBadgeStats, computeReadingStreak } from "@/lib/badges";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

export default function ParentDashboard() {
  const { setting, loading } = useSiteSetting();
  const [data, setData] = useState(null);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [stats, progress, sessions, books, counts] = await Promise.all([
          getBadgeStats(),
          base44.entities.ReadingProgress.filter({}),
          base44.entities.ReadingSession.filter({}),
          base44.entities.Book.list("-created_date", 100),
          fetchCatalogCounts(),
        ]);
        if (cancelled) return;
        const publishedBooks = (books || []).filter((b) => b.isPublished);
        const bookMap = new Map(publishedBooks.map((b) => [b.id, b]));
        const streak = computeReadingStreak(stats.finished);
        const totalMinutes = (progress || []).reduce(
          (sum, p) => sum + (p.totalReadingMin || 0),
          0
        );
        const inProgress = (progress || [])
          .filter((p) => (p.completionPct || 0) < 100 && p.lastReadAt)
          .sort((a, b) => new Date(b.lastReadAt) - new Date(a.lastReadAt))
          .slice(0, 4)
          .map((p) => ({ progress: p, book: bookMap.get(p.bookId) }))
          .filter((x) => x.book);
        const upcoming = (sessions || [])
          .filter((s) => new Date(s.scheduledDateTime) >= new Date())
          .sort((a, b) => new Date(a.scheduledDateTime) - new Date(b.scheduledDateTime))
          .slice(0, 3);
        setData({
          stats,
          streak,
          totalMinutes,
          inProgress,
          upcoming,
          bookMap,
          finishedCount: stats.totalCount,
          totalBooks: counts.books,
        });
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || dataLoading || !data) return <PageLoader />;

  const { stats, streak, totalMinutes, inProgress, upcoming, bookMap, finishedCount, totalBooks } = data;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">Reading Dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            Track reading progress, streaks, and upcoming sessions all in one place.
          </p>
        </header>

        <ThisWeekCard />
        <HabitLoopCard />
        <PhonicsProgressCard />

        <AllAccessPanel setting={setting} />

        {/* Stat tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          <StatTile
            icon={<BookOpen className="w-5 h-5" />}
            label="Stories Finished"
            value={finishedCount}
            sub={`of ${totalBooks} available`}
            tint="primary"
          />
          <StatTile
            icon={<Flame className="w-5 h-5" />}
            label="Current Streak"
            value={`${streak.current} day${streak.current === 1 ? "" : "s"}`}
            sub={streak.longest > 0 ? `best: ${streak.longest}` : "read today!"}
            tint="accent"
          />
          <StatTile
            icon={<Clock className="w-5 h-5" />}
            label="Reading Time"
            value={formatMinutes(totalMinutes)}
            sub="total"
            tint="primary"
          />
          <StatTile
            icon={<Award className="w-5 h-5" />}
            label="Badges Earned"
            value={stats.badges.length}
            sub={`next: ${stats.nextMilestone?.name || "all done!"}`}
            tint="accent"
          />
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Continue reading */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-foreground">Continue Reading</h2>
              <Link to="/library" className="text-sm font-semibold text-primary hover:underline">
                View library
              </Link>
            </div>
            {inProgress.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
                <BookOpen className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-muted-foreground">No books in progress yet.</p>
                <Link
                  to="/books"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  Browse books
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {inProgress.map(({ progress, book }) => (
                  <Link
                    key={progress.id}
                    to={`/read-along/${book.id}`}
                    className="flex items-center gap-4 p-3 rounded-2xl bg-card border border-border hover:soft-shadow transition-all"
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-muted flex-shrink-0">
                      <BookCover record={book} title={book.title} alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-foreground truncate">{book.title}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-accent rounded-full"
                            style={{ width: `${progress.completionPct || 0}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-muted-foreground">
                          {progress.completionPct || 0}%
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming sessions */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-foreground">Upcoming Sessions</h2>
              <Link to="/readingschedule" className="text-sm font-semibold text-primary hover:underline">
                Schedule
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
                <Calendar className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-muted-foreground">No sessions scheduled.</p>
                <Link
                  to="/readingschedule"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  Schedule a session
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcoming.map((s) => {
                  const book = bookMap.get(s.bookId);
                  const dt = new Date(s.scheduledDateTime);
                  return (
                    <Link
                      key={s.id}
                      to={book ? `/books/${book.id}` : "/readingschedule"}
                      className="flex items-center gap-4 p-3 rounded-2xl bg-card border border-border hover:soft-shadow transition-all"
                    >
                      <div className="flex flex-col items-center justify-center w-14 h-14 rounded-xl bg-accent/15 text-accent-foreground flex-shrink-0">
                        <span className="text-xs font-bold uppercase">
                          {dt.toLocaleString("en-US", { month: "short" })}
                        </span>
                        <span className="text-lg font-extrabold leading-none">{dt.getDate()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-foreground truncate">{s.bookTitle}</h3>
                        <p className="text-sm text-muted-foreground">
                          {dt.toLocaleString("en-US", {
                            weekday: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                          {s.recurrence !== "none" ? ` · ${s.recurrence}` : ""}
                        </p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <ReadingList />

        <ProfileManager />

        <PlacementCard />

        <ReadingCheckStats />

        <MyPrintables />

        {/* Suggested for You: each child's next stories, from their own path */}
        <SuggestedForYou />

        {/* Recent badges */}
        {stats.badges.length > 0 && (
          <section className="mt-10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-foreground">Recently Earned Badges</h2>
              <Link to="/progress" className="text-sm font-semibold text-primary hover:underline">
                All badges
              </Link>
            </div>
            <div className="flex flex-wrap gap-3">
              {stats.badges.slice(-5).reverse().map((b) => (
                <div
                  key={b.id}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-accent/15 text-accent-foreground"
                >
                  <Award className="w-4 h-4" />
                  <span className="font-semibold text-sm">{b.badgeName || b.badgeType}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </PageShell>
  );
}

function StatTile({ icon, label, value, sub, tint }) {
  const bg = tint === "accent" ? "bg-accent/15" : "bg-primary/10";
  const fg = tint === "accent" ? "text-accent-foreground" : "text-primary";
  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${bg} ${fg} mb-3`}>
        {icon}
      </div>
      <p className="text-2xl font-extrabold text-foreground">{value}</p>
      <p className="text-sm font-semibold text-foreground mt-0.5">{label}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
    </div>
  );
}

function formatMinutes(min) {
  if (!min || min < 60) return `${Math.round(min || 0)}m`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}