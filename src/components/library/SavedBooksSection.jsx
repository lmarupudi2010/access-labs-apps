import React, { useEffect, useState } from "react";
import { Headphones } from "lucide-react";
import { callProfiles, getActiveProfileId, listProfiles } from "@/lib/readerProfiles";
import LibraryBookCard from "@/components/library/LibraryBookCard";

// The books a child saved with the heart. A favourite belongs to the active
// child profile, so this shelf shows that profile's saved books.
export default function SavedBooksSection({ booksById, canSaveOffline = false }) {
  const [state, setState] = useState({ loading: true, profile: null, ids: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const profiles = await listProfiles().catch(() => []);
      const activeId = getActiveProfileId();
      const profile = profiles.find((p) => p.id === activeId) || profiles[0] || null;
      if (!profile) {
        if (!cancelled) setState({ loading: false, profile: null, ids: [] });
        return;
      }
      const res = await callProfiles("read", { profileId: profile.id }).catch(() => ({}));
      if (!cancelled) setState({ loading: false, profile, ids: res.favourites || [] });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading) return <p className="text-sm text-muted-foreground">Loading saved books…</p>;

  if (!state.profile) {
    return (
      <p className="text-sm text-muted-foreground">
        Choose a child profile in the reader, then tap the heart on a book to save it here.
      </p>
    );
  }

  const books = state.ids.map((id) => booksById[id]).filter(Boolean);
  if (books.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No saved books yet. Tap the heart on any book to keep it here.
      </p>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground mb-4">Saved for {state.profile.nickname}.</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {books.map((book) => (
          <LibraryBookCard
            key={book.id}
            book={book}
            actionLabel="Read Along"
            actionTo={`/read-along/${book.id}`}
            actionIcon={Headphones}
            canSaveOffline={canSaveOffline}
          />
        ))}
      </div>
    </>
  );
}