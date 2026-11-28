import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  listProfiles,
  pickActiveProfile,
  setActiveProfileId,
} from "@/lib/readerProfiles";
import useFavourites from "@/hooks/useFavourites";
import BookCover from "@/components/shared/BookCover";
import FavouriteHeart from "@/components/books/FavouriteHeart";

// "My reading list": every book the reader has saved with a heart, kept in
// ProfileFavourite. The list follows the chosen child profile, so each child
// keeps their own shelf.
export default function ReadingList() {
  const [profiles, setProfiles] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    listProfiles()
      .then((items) => {
        if (!alive) return;
        setProfiles(items);
        setSelectedId(pickActiveProfile(items)?.id || null);
      })
      .catch(() => alive && setProfiles([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const { ids, isSaved, toggle, busyId } = useFavourites(selectedId);

  useEffect(() => {
    let alive = true;
    if (ids.length === 0) {
      setBooks([]);
      return () => {
        alive = false;
      };
    }
    base44.entities.Book.filter({ id: { $in: ids }, isPublished: true })
      .then((rows) => alive && setBooks(rows || []))
      .catch(() => alive && setBooks([]));
    return () => {
      alive = false;
    };
  }, [ids]);

  const profile = profiles.find((p) => p.id === selectedId) || null;

  const chooseProfile = (profileId) => {
    setSelectedId(profileId);
    setActiveProfileId(profileId);
  };

  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Heart className="h-5 w-5 text-coral" /> My reading list
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {profile
              ? `Books ${profile.nickname} saved with a heart.`
              : "Add a child profile below to keep a reading list."}
          </p>
        </div>
        <Link to="/books" className="text-sm font-semibold text-primary hover:underline">
          Find more books
        </Link>
      </div>

      {profiles.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {profiles.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseProfile(item.id)}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                item.id === selectedId
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.nickname}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="aspect-[2/3] rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <Heart className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-muted-foreground">
            {profile
              ? `Nothing saved yet. Tap the heart on any book to keep it here for ${profile.nickname}.`
              : "No child profiles yet, so there is no reading list to keep."}
          </p>
          <Link
            to="/books"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Browse books
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {books.map((book) => (
            <li key={book.id} className="min-w-0">
              <div className="relative">
                <Link
                  to={`/books/${book.id}`}
                  className="block aspect-[2/3] overflow-hidden rounded-2xl border border-border bg-muted"
                >
                  <BookCover
                    record={book}
                    title={book.title}
                    alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
                  />
                </Link>
                <FavouriteHeart
                  saved={isSaved(book.id)}
                  busy={busyId === book.id}
                  onToggle={() => toggle(book.id)}
                  title={book.title}
                  className="absolute right-2 top-2"
                />
              </div>
              <Link
                to={`/books/${book.id}`}
                className="mt-2 block text-sm font-bold leading-snug text-foreground hover:text-primary line-clamp-2"
              >
                {book.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}