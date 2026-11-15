import { callProfiles } from "@/lib/readerProfiles";

// The child habit loop: today's minutes against a daily goal, the run of days
// read in a row, and the badges already earned. Every number is measured — no
// streaks are inferred and no badge is shown before it was really awarded.

export const GOAL_CHOICES = [10, 15, 20, 30];
export const DEFAULT_GOAL = 15;

// The finished-book milestones the app awards (see awardProfileBadges). The
// series and value badges have no fixed target, so they appear once earned.
export const BADGE_SHELF = [
  { key: "first_book", label: "First story", icon: "Sparkles", threshold: 1 },
  { key: "books_5", label: "5 stories", icon: "BookOpen", threshold: 5 },
  { key: "books_10", label: "10 stories", icon: "Library", threshold: 10 },
  { key: "books_25", label: "25 stories", icon: "Crown", threshold: 25 },
];

const pad = (n) => String(n).padStart(2, "0");

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function lastDays(count) {
  const days = [];
  const cursor = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(cursor);
    d.setDate(d.getDate() - i);
    days.push(localDay(d));
  }
  return days;
}

const round1 = (n) => Math.round(n * 10) / 10;

// Consecutive reading days ending today (or yesterday, so a streak is not lost
// while the child still has today to read).
export function streakFromDays(dayKeys) {
  let current = 0;
  const cursor = new Date();
  if (!dayKeys.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dayKeys.has(localDay(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const sorted = [...dayKeys].sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const day of sorted) {
    if (prev) {
      const diff = Math.round((new Date(day) - new Date(prev)) / 86400000);
      run = diff === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = day;
  }
  return { current, longest: Math.max(longest, current) };
}

export function buildHabit({ profile, activity = [], finishedCount = 0, badges = [] }) {
  const goal = Number(profile?.dailyGoalMinutes) > 0 ? Number(profile.dailyGoalMinutes) : DEFAULT_GOAL;
  const byDay = new Map();
  for (const row of activity) {
    if ((row.profileId || null) !== profile?.id) continue;
    const day = String(row.day || "").slice(0, 10);
    if (!day) continue;
    byDay.set(day, (byDay.get(day) || 0) + (Number(row.minutes) || 0));
  }

  const todayMinutes = round1(byDay.get(localDay()) || 0);
  const readingDays = new Set([...byDay.entries()].filter(([, m]) => m > 0).map(([d]) => d));
  const streak = streakFromDays(readingDays);
  const week = lastDays(7).map((day) => ({ day, minutes: round1(byDay.get(day) || 0) }));

  const held = new Set(badges.map((b) => `${b.badgeKey}|${b.value || ""}`));
  const earned = badges.map((b) => ({
    key: `${b.badgeKey}|${b.value || ""}`,
    label: b.label,
  }));
  const nextRule = BADGE_SHELF.find((rule) => !badges.some((b) => b.badgeKey === rule.key)) || null;

  return {
    goal,
    todayMinutes,
    goalMet: todayMinutes >= goal,
    pct: goal > 0 ? Math.min(100, Math.round((todayMinutes / goal) * 100)) : 0,
    streak,
    week,
    earned,
    heldKeys: held,
    nextRule,
    finishedCount,
    toGo: nextRule ? Math.max(0, nextRule.threshold - finishedCount) : 0,
    nextPct: nextRule ? Math.min(100, Math.round((finishedCount / nextRule.threshold) * 100)) : 0,
  };
}

export async function setDailyGoal(profileId, minutes) {
  const value = Math.round(Number(minutes));
  if (!profileId || !Number.isFinite(value)) return null;
  const res = await callProfiles("setGoal", { profileId, minutes: value });
  return res?.profile || null;
}