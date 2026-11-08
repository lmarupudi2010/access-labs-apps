import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, Award, Calendar, ChevronRight, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { getBadgeStats } from "@/lib/badges";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import WeeklyMinutesChart from "@/components/parentzone/WeeklyMinutesChart";

// PIN-gated Parent Zone. Read-only dashboard of the household's reading
// activity, pulled from existing entities (ReadingProgress, Badge,
// ReadingSession). No profile editing, no notifications, no fabricated
// ratings or quotes. Access is granted by the header lock icon + PIN gate,
// which navigates here on success; a direct visit also renders the gate.
export default function ParentZone() {
  const { setting } = useSiteSetting();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [progress, sessions, badges, books] = await Promise.all([
          base44.entities.ReadingProgress.filter({}),
          base44.entities.ReadingSession.filter({}),
          base44.entities.Badge.filter({}),
          base44.entities.Book.list("-created_date", 100),
        ]);
        if (cancelled) return;
        const publishedBooks = (books || []).filter((b) => b.isPublished);
        const bookMap = new Map(publishedBooks.map((b) => [b.id, b]));
        const stats = await getBadgeStats();

        const totalMinutes = (progress || []).reduce((s, p) => s + (p.totalReadingMin || 0), 0);
        const booksCompleted = stats.totalCount || 0;
        const badgesEarned = (badges || []).length;
        const lastReadDates = (progress || [])
          .map((p) => p.lastReadAt)
          .filter(Boolean)
          .sort((a, b) => new Date(b) - new Date(a));
        const lastReadAt = lastReadDates[0] || null;

        const inProgress = (progress || [])
          .filter((p) => (p.completionPct || 0) < 100 && p.lastReadAt)
          .sort((a, b) => new Date(b.lastReadAt) - new Date(a.lastReadAt))
          .slice(0, 5)
          .map((p) => ({ progress: p, book: bookMap.get(p.bookId) }))
          .filter((x) => x.book);

        const upcoming = (sessions || [])
          .filter((s) => new Date(s.scheduledDateTime) >= new Date())
          .sort((a, b) => new Date(a.scheduledDateTime) - new Date(b.scheduledDateTime))
          .slice(0, 4);

        // Weekly minutes: sum ReadingSession.durationMin per scheduled day
        // for the last 7 days. Honest proxy — no fabricated activity.
        const week = buildWeek();
        for (const s of sessions || []) {
          const dayKey = (s.scheduledDateTime || "").slice(0, 10);
          const entry = week.find((d) => d.key === dayKey);
          if (entry) entry.minutes += Number(s.durationMin || 0);
        }

        setData({
          totalMinutes,
          booksCompleted,
          badgesEarned,
          lastReadAt,
          inProgress,
          upcoming,
          week,
          recentBadges: (badges || []).slice(-4).reverse(),
        });
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || !data) return <PageLoader />;

  const { totalMinutes, booksCompleted, badgesEarned, lastReadAt, inProgress, upcoming, week, recentBadges } = data;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <header className="mb-8 flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </span>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">Parent Zone</h1>
            <p className="text-sm text-muted-foreground">A read-only view of your household's reading activity.</p>
          </div>
        </header>

        {/* Summary tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatTile icon={<Clock className="w-5 h-5" />} label="Minutes read" value={formatMinutes(totalMinutes)} tint="primary" />
          <StatTile icon={<BookOpen className="w-5 h-5" />} label="Books completed" value={booksCompleted} tint="accent" />
          <StatTile icon={<Award className="w-5 h-5" />} label="Badges earned" value={badgesEarned} tint="accent" />
          <StatTile
            icon={<Calendar className="w-5 h-5" />}
            label="Last read"
            value={lastReadAt ? new Date(lastReadAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}
            tint="primary"
          />
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Weekly minutes chart */}
          <section className="rounded-2xl bg-card border border-border p-5">
            <WeeklyMinutesChart data={week} />
            <p className="mt-3 text-xs text-muted-foreground">
              Based on scheduled reading sessions this week.
            </p>
          </section>

          {/* In-progress books */}
          <section>
            <h2 className="text-lg font-extrabold text-foreground mb-4">In-progress books</h2>
            {inProgress.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
                <BookOpen className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-muted-foreground">No books in progress yet.</p>
                <Link to="/Catalog/Books" className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors">
                  Browse books
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {inProgress.map(({ progress, book }) => (
                  <Link key={progress.id} to={`/read-along/${book.id}`} className="flex items-center gap-4 p-3 rounded-2xl bg-card border border-border hover:soft-shadow transition-all">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-muted flex-shrink-0">
                      {resolveImage(book) ? (
                        <Image src={resolveImage(book)} alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`} className="w-full h-full" fittingType="fill" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <BookOpen className="w-5 h-5 text-muted-foreground/40" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-foreground truncate">{book.title}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-accent rounded-full" style={{ width: `${progress.completionPct || 0}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-muted-foreground">{progress.completionPct || 0}%</span>
                      </div>
                      {progress.lastReadAt && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Last read {new Date(progress.lastReadAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming sessions */}
          <section>
            <h2 className="text-lg font-extrabold text-foreground mb-4">Upcoming sessions</h2>
            {upcoming.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
                <Calendar className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-muted-foreground">No sessions scheduled.</p>
                <Link to="/ReadingSchedule" className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors">
                  Schedule a session
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcoming.map((s) => {
                  const dt = new Date(s.scheduledDateTime);
                  return (
                    <div key={s.id} className="flex items-start gap-4 p-3 rounded-2xl bg-card border border-border">
                      <div className="flex flex-col items-center justify-center w-14 h-14 rounded-xl bg-accent/15 text-accent-foreground flex-shrink-0">
                        <span className="text-xs font-bold uppercase">{dt.toLocaleString("en-US", { month: "short" })}</span>
                        <span className="text-lg font-extrabold leading-none">{dt.getDate()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-foreground truncate">{s.bookTitle}</h3>
                        <p className="text-sm text-muted-foreground">
                          {dt.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}
                          {s.recurrence !== "none" ? ` · ${s.recurrence}` : ""}
                        </p>
                        {s.notes && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{s.notes}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent badges */}
          <section>
            <h2 className="text-lg font-extrabold text-foreground mb-4">Recent badges</h2>
            {recentBadges.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
                <Award className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-muted-foreground">No badges earned yet.</p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {recentBadges.map((b) => (
                  <div key={b.id} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-accent/15 text-accent-foreground">
                    <Award className="w-4 h-4" />
                    <span className="font-semibold text-sm">{b.name || b.badgeType}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </PageShell>
  );
}

function StatTile({ icon, label, value, tint }) {
  const bg = tint === "accent" ? "bg-accent/15" : "bg-primary/10";
  const fg = tint === "accent" ? "text-accent-foreground" : "text-primary";
  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${bg} ${fg} mb-3`}>{icon}</div>
      <p className="text-2xl font-extrabold text-foreground">{value}</p>
      <p className="text-sm font-semibold text-foreground mt-0.5">{label}</p>
    </div>
  );
}

function formatMinutes(min) {
  if (!min || min < 60) return `${Math.round(min || 0)}m`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// Build the last 7 days (oldest → newest) with short weekday labels.
function buildWeek() {
  const out = [];
  const today = new Date();
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    out.push({ key: d.toISOString().slice(0, 10), label: labels[d.getDay()], minutes: 0 });
  }
  return out;
}