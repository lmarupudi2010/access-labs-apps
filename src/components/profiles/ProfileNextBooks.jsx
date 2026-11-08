import React from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import BookCover from "@/components/shared/BookCover";

// Up to six real books for the profile's own age band that it has not finished.
// The heart saves the book to the profile (ProfileFavourite).
export default function ProfileNextBooks({ books, favourites, onToggleFavourite, busyId }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h4 className="text-sm font-bold text-foreground">Suggested next books</h4>
      {books.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          No unread books match this age band yet.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-3">
          {books.map((book) => {
            const saved = favourites.includes(book.id);
            return (
              <li key={book.id} className="min-w-0">
                <div className="relative">
                  <Link
                    to={`/Catalog/Books/${book.id}`}
                    className="block aspect-[3/4] rounded-lg overflow-hidden bg-muted border border-border"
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}