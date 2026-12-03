import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BookCover from "@/components/shared/BookCover";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import { getActiveProfileId, listProfiles } from "@/lib/readerProfiles";
import { clampLevel, levelName, levelOf } from "@/lib/readingLevels";

// "Just right for [nickname]": the books at the active child's own level and one
// above it, so a parent browsing the library can hand over a title that fits.
// Nothing renders until a child profile with a placed level is active.
export default function JustRightRow({ books }) {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const id = getActiveProfileId();
    if (!id) return undefined;
    let alive = true;
    listProfiles()
      .then((items) => {
        if (alive) setProfile(items.find((p) => p.id === id) || null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const level = clampLevel(profile?.reading_level);

  const picks = useMemo(() => {
    if (!level) return [];
    return (books || [])
      .filter((book) => {
        const l = levelOf(book);
        return l === level || l === level + 1;
      })
      .slice(0, 10);
  }, [books, level]);

  if (!level || !picks.length) return null;

  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-5 soft-shadow">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold text-foreground">Just right for {profile.nickname}</h2>
        <p className="text-xs font-semibold text-muted-foreground">
          {level < 12
            ? `${levelName(level)} and ${levelName(level + 1)} — levels ${level} and ${level + 1}`
            : `${levelName(level)} — level ${level}`}
        </p>
      </div>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 hide-scrollbar">
        {picks.map((book) => (
          <Link
            key={book.id}
            to={`/books/${book.slug || book.id}`}
            className="w-[124px] shrink-0 snap-start"
          >
            <div className="aspect-[2/3] overflow-hidden rounded-xl bg-muted">
              <BookCover record={book} title={book.title} alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`} />
            </div>
            <p className="mt-2 line-clamp-2 text-xs font-bold leading-snug text-foreground">{book.title}</p>
            <div className="mt-1">
              <ReadingLevelBadge book={book} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}