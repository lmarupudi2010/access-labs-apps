import { useCallback, useEffect, useState } from "react";
import { callProfiles } from "@/lib/readerProfiles";

// The books one reader profile has saved (ProfileFavourite), loaded once and
// kept in step with every heart the user taps. All reads and writes go through
// the readerProfiles function, which checks the profile belongs to the caller.
export default function useFavourites(profileId) {
  const [ids, setIds] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let alive = true;
    setIds([]);
    if (!profileId) return () => { alive = false; };
    callProfiles("read", { profileId })
      .then((read) => alive && setIds(read.favourites || []))
      .catch(() => alive && setIds([]));
    return () => { alive = false; };
  }, [profileId]);

  const toggle = useCallback(
    async (bookId) => {
      if (!profileId || !bookId) return null;
      const saved = !ids.includes(bookId);
      setBusyId(bookId);
      try {
        const result = await callProfiles("favourite", { profileId, bookId, saved });
        setIds(result.favourites || []);
        return saved;
      } catch {
        // The heart simply stays as it was.
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [ids, profileId]
  );

  return { ids, isSaved: (bookId) => ids.includes(bookId), toggle, busyId };
}