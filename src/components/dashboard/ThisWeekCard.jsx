import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, Flame, HelpCircle, Mic, Sparkles, ChevronRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { ensureUserProfile, updateUserProfile } from "@/lib/userProfile";

// "This week" for every child profile: the same numbers the Sunday email
// carries, built live so the card is current even mid-week. Each child's
// suggestion can never be a book they have already finished.

function isQuiet(child) {
  return (
    child.booksFinished === 0 &&
    child.minutesRead === 0 &&
    child.questionsAnswered === 0 &&
    child.recordings === 0
  );
}

export default function ThisWeekCard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    base44.functions
      .invoke("weeklySummary", { action: "current", timeZone })
      .then((res) => {
        if (alive) setData(res?.data || null);
      })
      .catch(() => {
        if (alive) setData(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // The 6pm send follows the parent's own clock, so remember the zone the
  // browser reports the first time they visit the dashboard.
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (!timeZone) return;
    (async () => {
      const profile = await ensureUserProfile(user.id, {
        displayName: user.full_name || "",
        timeZone,
      });
      if (!alive || !profile) return;
      if (!profile.timeZone) await updateUserProfile(profile.id, { timeZone }).catch(() => {});
    })();
    return () => {
      alive = false;
    };
  }, [user?.id]);

  if (loading) {
    return (
      <section className="rounded-2xl bg-card border border-border p-6 mb-10">
        <div className="h-5 w-32 rounded-full bg-muted animate-pulse" />
        <div className="mt-4 h-16 rounded-xl bg-muted/60 animate-pulse" />
      </section>
    );
  }

  const children = data?.children || [];

  return (
    <section className="rounded-2xl bg-card border border-border p-6 mb-10 soft-shadow">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-xl font-extrabold text-foreground inline-flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent-foreground" />
            This week
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            The last seven days for each child. Arrives by email on Sunday evening.
          </p>
        </div>
        <Link to="/settings" className="text-sm font-semibold text-primary hover:underline whitespace-nowrap">
          Email settings
        </Link>
      </div>

      {children.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center">
          <p className="text-muted-foreground">
            Add a child profile below and their week will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {children.map((child) => (
            <div key={child.profileId} className="rounded-xl border border-border bg-background/60 p-4">
              <div className="flex items-baseline justify-between gap-3 flex-wrap">
                <h3 className="font-bold text-foreground">{child.nickname}</h3>
                {child.streak > 1 && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-foreground">
                    <Flame className="w-3.5 h-3.5" />
                    {child.streak}-day streak
                  </span>
                )}
              </div>

              {isQuiet(child) ? (
                <p className="mt-2 text-sm text-muted-foreground italic">
                  A quiet week. Here's a 5-minute story to restart with.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-primary" />
                    {child.booksFinished} {child.booksFinished === 1 ? "book" : "books"}
                  </span>
                  {child.minutesRead > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-primary" />
                      {child.minutesRead} min
                    </span>
                  )}
                  {child.questionsAnswered > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <HelpCircle className="w-4 h-4 text-primary" />
                      {child.questionsCorrect}/{child.questionsAnswered} right ({child.correctPct}%)
                    </span>
                  )}
                  {child.recordings > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mic className="w-4 h-4 text-primary" />
                      {child.recordings} {child.recordings === 1 ? "recording" : "recordings"}
                    </span>
                  )}
                </div>
              )}

              {child.suggestedBookId && (
                <Link
                  to={`/books/${child.suggestedBookSlug || child.suggestedBookId}`}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  Next up: {child.suggestedBookTitle}
                  <ChevronRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}