// Builds one child's week for the parent summary: what they finished, how long
// they read, how their story checks went, recordings made, their streak and the
// one book to suggest next. Every number here comes from a record the child's
// own reading produced — nothing is estimated. Used by the weeklySummary
// function for both the dashboard card and the Sunday email, so the two always
// say the same thing.

import { levelFromAge } from './readingLevel.ts';

const DAY_MS = 86400000;

export type WeekWindow = { start: string; end: string };

export type ProfileSummary = {
  profileId: string;
  nickname: string;
  booksFinished: number;
  // The storybooks finished inside the week, by title, for the parent email.
  finishedTitles: string[];
  minutesRead: number;
  questionsAnswered: number;
  questionsCorrect: number;
  correctPct: number;
  recordings: number;
  streak: number;
  suggestedBookId: string;
  suggestedBookTitle: string;
  suggestedBookSlug: string;
};

// ── Calendar helpers ────────────────────────────────────────────────────────

export function shiftDay(day: string, delta: number): string {
  const t = Date.parse(`${day}T12:00:00Z`);
  return new Date(t + delta * DAY_MS).toISOString().slice(0, 10);
}

// The parent's own wall clock, so "Sunday 6pm" means their Sunday, not the
// server's. Falls back to the app's home timezone if the zone is unusable.
export function zonedParts(timeZone: string, now = new Date()) {
  const zone = String(timeZone || '') || 'America/Chicago';
  const parts: Record<string, string> = {};
  try {
    for (const p of new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      weekday: 'short',
      hour12: false,
    }).formatToParts(now)) {
      parts[p.type] = p.value;
    }
  } catch {
    return fallbackParts(now);
  }
  if (!parts.year) return fallbackParts(now);
  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour,
    weekday: parts.weekday,
    dayOfMonth: Number(parts.day),
  };
}

function fallbackParts(now: Date) {
  return {
    day: now.toISOString().slice(0, 10),
    hour: now.getUTCHours(),
    weekday: 'Sun',
    dayOfMonth: now.getUTCDate(),
  };
}

export function weekWindowEnding(day: string): WeekWindow {
  return { start: shiftDay(day, -6), end: day };
}

// "10–16 November", or both months when the week straddles one. Shared by the
// parent summary email and the teacher report so both label the week the same.
export function weekLabel(window: WeekWindow): string {
  const start = new Date(`${window.start}T12:00:00Z`);
  const end = new Date(`${window.end}T12:00:00Z`);
  const month = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  if (month(start) === month(end)) {
    return `${start.getUTCDate()}–${end.getUTCDate()} ${month(end)}`;
  }
  return `${start.getUTCDate()} ${month(start)} – ${end.getUTCDate()} ${month(end)}`;
}

function dayOf(value: unknown): string {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const t = Date.parse(raw);
  return Number.isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10);
}

function inWindow(value: unknown, window: WeekWindow) {
  const day = dayOf(value);
  return !!day && day >= window.start && day <= window.end;
}

// ── Suggested next book ─────────────────────────────────────────────────────

function themeList(book: any): string[] {
  if (!book) return [];
  if (Array.isArray(book.theme_tags) && book.theme_tags.length) {
    return book.theme_tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean);
  }
  return String(book.themes || '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

function bookLevel(book: any) {
  const stored = Number(book?.reading_level);
  if (Number.isFinite(stored) && stored > 0) return stored;
  return levelFromAge(book?.age_min, book?.age_max);
}

// One book: same level or one above, not already read, and — when the child has
// finished anything — sharing a theme with what they finished.
export function pickSuggestedBook({ books, readIds, themes, level }: {
  books: any[];
  readIds: Set<string>;
  themes: string[];
  level: number | null;
}) {
  const candidates = (books || []).filter(
    (b) => b && b.id && b.isPublished !== false && b.readAlongEnabled !== false && !readIds.has(b.id)
  );
  if (!candidates.length) return null;

  const score = (b: any) => {
    const overlap = themeList(b).filter((t) => themes.includes(t)).length;
    const distance = level ? Math.abs(bookLevel(b) - (level + 0.5)) : 0;
    return overlap * 10 - distance;
  };
  const ordered = [...candidates].sort(
    (a, b) => score(b) - score(a) || (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
  );

  const atRightLevel = level
    ? ordered.filter((b) => {
        const lv = bookLevel(b);
        return lv >= level && lv <= level + 1;
      })
    : ordered;

  const themed = themes.length
    ? atRightLevel.filter((b) => themeList(b).some((t) => themes.includes(t)))
    : [];

  const chosen = themed[0] || atRightLevel[0] || ordered[0];
  if (!chosen) return null;
  return {
    id: String(chosen.id),
    title: String(chosen.title || ''),
    slug: String(chosen.slug || ''),
  };
}

// ── One child's week ────────────────────────────────────────────────────────

function streakFromDays(days: string[], endDay: string) {
  const set = new Set(days.filter(Boolean));
  if (!set.size) return 0;
  let cursor = endDay;
  if (!set.has(cursor)) {
    cursor = shiftDay(endDay, -1);
    if (!set.has(cursor)) return 0;
  }
  let count = 0;
  while (set.has(cursor) && count < 400) {
    count += 1;
    cursor = shiftDay(cursor, -1);
  }
  return count;
}

export async function buildProfileSummary(base44, {
  profile,
  window,
  books,
}: {
  profile: any;
  window: WeekWindow;
  books: any[];
}): Promise<ProfileSummary> {
  const s = base44.asServiceRole.entities;
  const profileId = String(profile.id);
  const [finishedRows, quizRows, activityRows, recordingRows, progressRows] = await Promise.all([
    s.FinishedBook.filter({ profileId }),
    s.QuizResult.filter({ child_profile_id: profileId }),
    s.ReadingActivity.filter({ profileId }),
    s.UserBookRecording.filter({ profileId }),
    s.ReadingProgress.filter({ profileId }),
  ]);

  const finished = finishedRows || [];
  const finishedThisWeek = finished.filter((r) => inWindow(r.finishedDate || r.created_date, window));

  const minutesRead = Math.round(
    (activityRows || [])
      .filter((r) => inWindow(r.day, window))
      .reduce((sum, r) => sum + (Number(r.minutes) || 0), 0)
  );

  const quizzesThisWeek = (quizRows || []).filter((r) => inWindow(r.completed_at || r.created_date, window));
  const questionsAnswered = quizzesThisWeek.reduce((sum, r) => sum + (Number(r.totalQuestions) || 0), 0);
  const questionsCorrect = quizzesThisWeek.reduce((sum, r) => sum + (Number(r.score) || 0), 0);
  const correctPct = questionsAnswered > 0 ? Math.round((questionsCorrect / questionsAnswered) * 100) : 0;

  const recordings = (recordingRows || []).filter((r) => inWindow(r.created_date, window)).length;

  const readingDays = [
    ...(activityRows || []).map((r) => dayOf(r.day)),
    ...finished.map((r) => dayOf(r.finishedDate || r.created_date)),
  ];
  const streak = streakFromDays(readingDays, window.end);

  const bookById = new Map((books || []).map((b) => [b.id, b]));
  const finishedBooks = finished.map((r) => bookById.get(r.bookId)).filter(Boolean);
  const finishedThisWeekTitles = finishedThisWeek
    .map((r) => bookById.get(r.bookId))
    .filter(Boolean)
    .map((b) => String(b.title || '').trim())
    .filter(Boolean);
  const themes = Array.from(new Set(finishedBooks.flatMap((b) => themeList(b))));

  const readIds = new Set<string>(finished.map((r) => String(r.bookId)));
  for (const row of progressRows || []) if (row.bookId) readIds.add(String(row.bookId));

  const storedLevel = Number(profile.reading_level);
  const levels = finishedBooks.map((b) => bookLevel(b)).filter((n) => Number.isFinite(n) && n > 0);
  const level = Number.isFinite(storedLevel) && storedLevel > 0
    ? storedLevel
    : levels.length
    ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length)
    : null;

  const suggestion = pickSuggestedBook({ books, readIds, themes, level });

  return {
    profileId,
    nickname: String(profile.nickname || 'Reader'),
    booksFinished: finishedThisWeek.length,
    finishedTitles: finishedThisWeekTitles,
    minutesRead,
    questionsAnswered,
    questionsCorrect,
    correctPct,
    recordings,
    streak,
    suggestedBookId: suggestion ? suggestion.id : '',
    suggestedBookTitle: suggestion ? suggestion.title : '',
    suggestedBookSlug: suggestion ? suggestion.slug : '',
  };
}