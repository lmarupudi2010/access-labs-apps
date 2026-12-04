import React from "react";
import { Link } from "react-router-dom";
import { Heart, Sparkles } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { clampLevel, levelBadgeText, levelLabel } from "@/lib/readingLevels";

// The recommendation widget on a child's profile: three books picked from this
// reader's age band and its placed reading level. The heart saves a book to the
// profile's favourites.
export default function ProfileNextBooks({ books, profile, favourites, onToggleFavourite, busyId }) {
  const level = clampLevel(profile?.reading_level);
  const band = String(profile?.ageBand || "").trim();
  const basis = [band, level ? levelLabel(level) : ""].filter(Boolean).join(" · ");

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
          <Sparkles className="w-4 h-4 text-primary" />
          Three books for {profile?.nickname || "this reader"}
        </h4>
        {basis && <span className="text-xs text-muted-foreground">Chosen for {basis}</span>}
      </div>

      {!level && (
        <p className="mt-1 text-xs text-muted-foreground">
          Place a reading level to sharpen these picks.
        </p>
      )}

      {books.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          No unread books match this profile yet.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-3">
          {books.map((book) => {
            const saved = favourites.includes(book.id);
            const levelText = levelBadgeText(book.reading_level);
            return (
              <li key={book.id} className="min-w-0">
                <div className="relative">
                  <Link
                    to={`/books/${book.slug || book.id}`}
                    className="block aspect-[2/3] rounded-lg overflow-hidden bg-muted border border-border"
                  >
                    <BookCover record={book} title={book.title} alt={`Cover of ${book.title}`} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => onToggleFavourite(book.id, !saved)}
                    disabled={busyId === book.id}
                    aria-pressed={saved}
                    aria-label={saved ? `Remove ${book.title} from favourites` : `Save ${book.title} to favourites`}
                    className="absolute top-1 right-1 inline-flex items-center justify-center w-7 h-7 rounded-full bg-card/95 border border-border shadow-sm disabled:opacity-50"
                  >
                    <Heart className={`w-3.5 h-3.5 ${saved ? "fill-coral text-coral" : "text-muted-foreground"}`} />
                  </button>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-foreground leading-snug line-clamp-2">
                  {book.title}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                  {[levelText, book.ageRange].filter(Boolean).join(" · ")}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}