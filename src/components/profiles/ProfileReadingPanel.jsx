import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  awardProfileBadges,
  callProfiles,
  loadProfileOptions,
  matchesBand,
} from "@/lib/readerProfiles";
import ProfileAvatar from "@/components/profiles/ProfileAvatar";
import ProfileStatsGrid from "@/components/profiles/ProfileStatsGrid";
import ProfileComprehensionPanel from "@/components/profiles/ProfileComprehensionPanel";
import ProfileBadgeList from "@/components/profiles/ProfileBadgeList";
import ProfileNextBooks from "@/components/profiles/ProfileNextBooks";
import { clampLevel, levelOf } from "@/lib/readingLevels";
import UpNextManage from "@/components/dashboard/UpNextManage";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const asArray = (page) => page?.items ?? (Array.isArray(page) ? page : []);

// One profile's reading, read from the real records that carry its profileId.
export default function ProfileReadingPanel({ profile }) {
  const [loading, setLoading] = useState(true);
  const [finished, setFinished] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [books, setBooks] = useState([]);
  const [badges, setBadges] = useState([]);
  const [favourites, setFavourites] = useState([]);
  const [valueList, setValueList] = useState([]);
  const [busyBook, setBusyBook] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const [finishedPage, sessionPage, bookPage, read, options] = await Promise.all([
        base44.entities.FinishedBook.filter({ profileId: profile.id }, { limit: 500 }).catch(() => []),
        base44.entities.ReadingSession.filter({ profileId: profile.id }, { limit: 500 }).catch(() => []),
        base44.entities.Book.filter({ isPublished: true }, { limit: 300 }).catch(() => []),
        callProfiles("read", { profileId: profile.id }).catch(() => ({ badges: [], favourites: [] })),
        loadProfileOptions(),
      ]);
      if (!alive) return;
      setFinished(asArray(finishedPage));
      setSessions(asArray(sessionPage));
      setBooks(asArray(bookPage));
      setBadges(read.badges || []);
      setFavourites(read.favourites || []);
      setValueList(options.values || []);
      setLoading(false);
      // Keep the badge set current from the records that now exist.
      awardProfileBadges(profile.id).then((result) => {
        if (alive && result?.badges) setBadges(result.badges);
      });
    })();
    return () => {
      alive = false;
    };
  }, [profile.id]);

  const finishedIds = useMemo(() => new Set(finished.map((f) => f.bookId)), [finished]);

  const stats = useMemo(() => {
    const since = Date.now() - WEEK_MS;
    const weekCount = finished.filter((f) => {
      const stamp = f.finishedDate || f.created_date;
      const time = stamp ? new Date(stamp).getTime() : NaN;
      return Number.isFinite(time) && time >= since;
    }).length;
    const minutes = sessions.reduce((sum, s) => sum + (Number(s.durationMin) || 0), 0);
    const tags = new Set();
    books.forEach((book) => {
      if (!finishedIds.has(book.id)) return;
      (book.theme_tags || []).forEach((tag) => {
        if (valueList.includes(tag)) tags.add(tag);
      });
    });
    return { weekCount, minutes, valuesCovered: [...tags] };
  }, [finished, sessions, books, finishedIds, valueList]);

  // Three books for this child: its own age band first, then whichever of those
  // sits closest to the level the child was placed at. A book with no level is
  // only used once the levelled ones run out.
  const suggestions = useMemo(() => {
    const level = clampLevel(profile.reading_level);
    const pool = books.filter(
      (book) => !finishedIds.has(book.id) && matchesBand(book, profile.ageBand)
    );
    if (!level) return pool.slice(0, 3);
    const distance = (book) => {
      const bookLevel = levelOf(book);
      return bookLevel ? Math.abs(bookLevel - level) : 99;
    };
    return pool
      .slice()
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, 3);
  }, [books, finishedIds, profile.ageBand, profile.reading_level]);

  const toggleFavourite = useCallback(
    async (bookId, saved) => {
      setBusyBook(bookId);
      try {
        const result = await callProfiles("favourite", { profileId: profile.id, bookId, saved });
        setFavourites(result.favourites || []);
      } catch {
        /* the heart simply stays as it was */
      } finally {
        setBusyBook(null);
      }
    },
    [profile.id]
  );

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading this profile's reading…
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card/60 p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-3">
        <ProfileAvatar avatarKey={profile.avatarKey} className="w-12 h-12" />
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold text-foreground truncate">{profile.nickname}</h3>
          <p className="text-xs text-muted-foreground">{profile.ageBand}</p>
        </div>
      </div>

      <ProfileStatsGrid
        weekCount={stats.weekCount}
        minutes={stats.minutes}
        valuesCovered={stats.valuesCovered}
        badgeCount={badges.length}
      />

      <ProfileComprehensionPanel profile={profile} booksFinished={finished.length} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ProfileBadgeList badges={badges} />
        <div className="rounded-xl border border-border bg-card p-4">
          <h4 className="text-sm font-bold text-foreground">Saved favourites</h4>
          {favourites.length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">Nothing saved yet.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm text-foreground">
              {favourites.slice(0, 6).map((id) => {
                const book = books.find((b) => b.id === id);
                return <li key={id} className="truncate">{book ? book.title : "Saved book"}</li>;
              })}
            </ul>
          )}
        </div>
      </div>

      <UpNextManage profile={profile} />

      <ProfileNextBooks
        books={suggestions}
        level={profile.reading_level}
        favourites={favourites}
        onToggleFavourite={toggleFavourite}
        busyId={busyBook}
      />
    </div>
  );
}