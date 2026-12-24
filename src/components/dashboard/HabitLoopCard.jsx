import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Flame, Sparkles, Target } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { awardProfileBadges, listProfiles } from "@/lib/readerProfiles";
import { buildHabit, setDailyGoal, localDay, DEFAULT_GOAL } from "@/lib/habitLoop";
import { logReadingMinutes } from "@/lib/readingActivity";
import HabitGoalRing from "./habit/HabitGoalRing";
import HabitStreakRow from "./habit/HabitStreakRow";
import HabitBadgeShelf from "./habit/HabitBadgeShelf";
import GoalChooser from "./habit/GoalChooser";
import LogReadingRow from "./habit/LogReadingRow";
import ReadingGoalChart from "./habit/ReadingGoalChart";

// The child habit loop for every child profile: today's minutes against their
// own daily goal, the streak of days read in a row, and the badges earned so
// far with the next one in reach. Minutes come from the reader's own activity
// rows and badges from the award function, so nothing here is estimated.
export default function HabitLoopCard() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [loggingId, setLoggingId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    (async () => {
      try {
        const [profiles, activityPage, finished] = await Promise.all([
          listProfiles(),
          base44.entities.ReadingActivity.filter({}, { sort: "-day", limit: 200 }),
          base44.entities.FinishedBook.filter({}),
        ]);
        if (!alive) return;
        const activity = activityPage?.items ?? (Array.isArray(activityPage) ? activityPage : []);
        const finishedRows = finished?.items ?? (Array.isArray(finished) ? finished : []);

        const loaded = [];
        for (const profile of profiles) {
          const badgeRes = await awardProfileBadges(profile.id);
          loaded.push({
            profile,
            activity,
            badges: badgeRes?.badges || [],
            finishedCount: finishedRows.filter((f) => f.profileId === profile.id).length,
          });
        }
        if (alive) setRows(loaded);
      } catch {
        if (alive) setRows([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const changeGoal = async (profileId, minutes) => {
    setSavingId(profileId);
    setError("");
    try {
      const saved = await setDailyGoal(profileId, minutes);
      setRows((prev) =>
        (prev || []).map((row) =>
          row.profile.id === profileId
            ? {
                ...row,
                profile: {
                  ...row.profile,
                  dailyGoalMinutes: saved?.dailyGoalMinutes || minutes,
                },
              }
            : row
        )
      );
    } catch {
      setError("That goal could not be saved. Please try again.");
    } finally {
      setSavingId(null);
    }
  };

  // Minutes a parent logs by hand go into the child's own row for today, the
  // same row the reader ticks, so the ring and the streak both update.
  const logMinutes = async (profileId, minutes) => {
    if (!user?.id) return;
    setLoggingId(profileId);
    setError("");
    try {
      await logReadingMinutes({ userId: user.id, profileId, minutes });
      setRows((prev) =>
        (prev || []).map((row) =>
          row.profile.id === profileId
            ? {
                ...row,
                activity: [...(row.activity || []), { profileId, day: localDay(), minutes }],
              }
            : row
        )
      );
    } catch {
      setError("Those minutes could not be saved. Please try again.");
    } finally {
      setLoggingId(null);
    }
  };

  return (
    <section className="mb-10 rounded-2xl border border-border bg-card p-6 soft-shadow">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="inline-flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Target className="w-5 h-5 text-primary" />
            Reading habit
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A daily goal, a streak to keep alive and badges to collect — the small rewards that keep
            a child coming back to their books.
          </p>
        </div>
        <Link
          to="/progress"
          className="whitespace-nowrap text-sm font-semibold text-primary hover:underline"
        >
          All progress
        </Link>
      </div>

      {error ? <p className="mb-3 text-sm font-semibold text-destructive">{error}</p> : null}

      {rows === null ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-xl bg-muted/60" />
          <div className="h-28 animate-pulse rounded-xl bg-muted/40" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center">
          <Sparkles className="mx-auto mb-2 h-7 w-7 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-muted-foreground">
            Add a child profile and their daily goal, streak and badges appear here.
          </p>
          <Link
            to="/settings"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Add a child profile
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((row) => {
            const habit = buildHabit(row);
            return (
              <div
                key={row.profile.id}
                className="rounded-2xl border border-border bg-background/60 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold text-foreground">{row.profile.nickname}</h3>
                    {habit.goalMet ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                        <Flame className="h-3.5 w-3.5" /> Goal met
                      </span>
                    ) : null}
                  </div>
                  <GoalChooser
                    value={habit.goal || DEFAULT_GOAL}
                    saving={savingId === row.profile.id}
                    onChange={(minutes) => changeGoal(row.profile.id, minutes)}
                  />
                </div>

                <div className="mt-4 grid items-center gap-5 sm:grid-cols-[auto,1fr]">
                  <HabitGoalRing
                    minutes={habit.todayMinutes}
                    goal={habit.goal}
                    pct={habit.pct}
                    met={habit.goalMet}
                  />
                  <HabitStreakRow streak={habit.streak} week={habit.week} />
                </div>

                <div className="mt-4">
                  <LogReadingRow
                    saving={loggingId === row.profile.id}
                    onLog={(minutes) => logMinutes(row.profile.id, minutes)}
                  />
                </div>

                <div className="mt-4">
                  <ReadingGoalChart activity={row.activity} profile={row.profile} />
                </div>

                <div className="mt-4">
                  <HabitBadgeShelf
                    earned={habit.earned}
                    nextRule={habit.nextRule}
                    finishedCount={habit.finishedCount}
                    toGo={habit.toGo}
                    nextPct={habit.nextPct}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}