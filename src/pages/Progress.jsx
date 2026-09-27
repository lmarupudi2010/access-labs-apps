import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, BookOpen, Flame } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BadgeCard from "@/components/progress/BadgeCard";
import MilestoneBadge from "@/components/progress/MilestoneBadge";
import { getBadgeStats, computeReadingStreak } from "@/lib/badges";

export default function Progress() {
  const { setting, loading } = useSiteSetting();
  const [stats, setStats] = useState(null);
  const [books, setBooks] = useState([]);
  const [streak, setStreak] = useState({ current: 0, longest: 0 });
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, allBooks] = await Promise.all([
          getBadgeStats(),
          base44.entities.Book.list("-created_date", 100),
        ]);
        if (cancelled) return;
        setStats(s);
        setBooks(allBooks.filter((b) => b.isPublished));
        setStreak(computeReadingStreak(s.finished));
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

  if (loading || dataLoading || !stats) return <PageLoader />;

  const bookMap = new Map(books.map((b) => [b.id, b]));
  const completed = stats.finished
    .map((f) => ({ record: f, book: bookMap.get(f.bookId) }))
    .filter((x) => x.book)
    .sort(
      (a, b) =>
        new Date(b.record.finishedDate || b.record.created_date) -
        new Date(a.record.finishedDate || a.record.created_date)
    );

  const total = books.length;
  const done = stats.totalCount;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const next = stats.nextMilestone;
  const toNext = next ? Math.max(0, next.threshold - done) : 0;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <header className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/20 text-accent-foreground mb-4">
            <Award className="w-8 h-8" />
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">Reading Progress</h1>
          <p className="mt-2 text-muted-foreground max-w-xl mx-auto">
            Finish stories to earn digital badges automatically. Watch your collection grow!
          </p>
        </header>

        {streak.current > 0 && (
          <div className="max-w-2xl mx-auto mb-8 flex items-center justify-center gap-3">
            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-accent/15 text-accent-foreground">
              <Flame className="w-5 h-5" />
              <span className="font-bold text-lg">{streak.current}-day reading streak</span>
            </div>
            {streak.longest > streak.current && (
              <span className="text-sm text-muted-foreground">Best: {streak.longest} days</span>
            )}
          </div>
        )}

        <div className="max-w-2xl mx-auto mb-12">
          <div className="flex items-center justify-between mb-2 text-sm font-semibold text-foreground">
            <span>{done} of {total} stories completed</span>
            <span className="text-accent-foreground">{pct}%</span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          {next && (
            <p className="text-center text-sm text-muted-foreground mt-2">
              {toNext} more to earn <span className="font-semibold text-foreground">{next.name}</span>
            </p>
          )}
        </div>

        <section className="mb-12">
          <h2 className="text-xl font-extrabold text-foreground mb-4 text-center">Achievement Badges</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 max-w-4xl mx-auto">
            {stats.allMilestones.map((m) => {
              const earned = stats.badges.find((b) => b.badgeType === m.type);
              return (
                <MilestoneBadge
                  key={m.type}
                  milestone={m}
                  earned={!!earned}
                  earnedAt={earned?.earnedAt}
                />
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-extrabold text-foreground mb-4 text-center">Your Story Badges</h2>
          {done === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center max-w-xl mx-auto">
              <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" strokeWidth={1.5} />
              <h3 className="text-xl font-bold text-foreground">No badges yet</h3>
              <p className="mt-1 text-muted-foreground">
                Read a story to the end and a badge will be awarded automatically.
              </p>
              <Link
                to="/Catalog/Books"
                className="mt-5 inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                Browse books
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
              {completed.map(({ record, book }) => (
                <BadgeCard key={record.id} book={book} finishedDate={record.finishedDate || record.created_date} />
              ))}
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}