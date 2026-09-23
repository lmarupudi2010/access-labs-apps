import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Award, BookOpen, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { MILESTONES } from "@/lib/badges";
import MilestoneBadge from "@/components/progress/MilestoneBadge";
import BadgeCard from "@/components/progress/BadgeCard";

// Profile section showing badges earned from completed books. Linked to the
// ReadingProgress entity via realtime subscription — updates automatically when
// a book is completed (completedAt set) or progress changes.
export default function ProfileBadges() {
  const { user } = useAuth();
  const [completed, setCompleted] = useState([]);
  const [badges, setBadges] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [progress, badgeRows, allBooks] = await Promise.all([
        base44.entities.ReadingProgress.filter({}),
        base44.entities.Badge.filter({}),
        base44.entities.Book.list("-created_date", 200),
      ]);
      const done = (progress || []).filter((p) => p.completedAt);
      setCompleted(done);
      setBadges(badges || []);
      setBooks((allBooks || []).filter((b) => b.isPublished));
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Realtime subscription — auto-refresh when ReadingProgress changes.
    const unsubscribe = base44.entities.ReadingProgress.subscribe(() => {
      load();
    });
    return unsubscribe;
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="w-6 h-6 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const bookMap = new Map(books.map((b) => [b.id, b]));
  const earnedTypes = new Set((badges || []).map((b) => b.badgeType));
  const doneCount = completed.length;
  const nextMilestone = MILESTONES.find((m) => !earnedTypes.has(m.type));
  const toNext = nextMilestone ? Math.max(0, nextMilestone.threshold - doneCount) : 0;

  const completedBadges = completed
    .map((p) => ({ record: p, book: bookMap.get(p.bookId) }))
    .filter((x) => x.book)
    .sort((a, b) => new Date(b.record.completedAt) - new Date(a.record.completedAt));

  return (
    <div className="space-y-6">
      {/* Stats summary */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent/15 text-accent-foreground font-semibold text-sm">
          <Award className="w-4 h-4" />
          {doneCount} {doneCount === 1 ? "story" : "stories"} completed
        </div>
        {nextMilestone && (
          <span className="text-sm text-muted-foreground">
            {toNext} more to earn <span className="font-semibold text-foreground">{nextMilestone.name}</span>
          </span>
        )}
      </div>

      {/* Milestone badges */}
      <div>
        <h3 className="text-sm font-bold text-foreground mb-3">Achievement Badges</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {MILESTONES.map((m) => {
            const earned = badges.find((b) => b.badgeType === m.type);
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
      </div>

      {/* Completed book badges */}
      <div>
        <h3 className="text-sm font-bold text-foreground mb-3">Story Badges</h3>
        {doneCount === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center">
            <BookOpen className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
            <p className="text-sm text-muted-foreground">
              No badges yet — finish a story to earn your first badge.
            </p>
            <Link
              to="/Catalog/Books"
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse books
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {completedBadges.map(({ record, book }) => (
              <BadgeCard
                key={record.id}
                book={book}
                finishedDate={record.completedAt}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}