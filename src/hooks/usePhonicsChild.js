import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { getActiveProfileId } from "@/lib/readerProfiles";

// Which child is using Learn to Read right now. Progress belongs to a Reader
// profile, so this resolves the active one; with none chosen the path is still
// playable, it just cannot remember how far the child got.
export default function usePhonicsChild() {
  const { user, isAuthenticated } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const id = getActiveProfileId();
      if (!id) {
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const record = await base44.entities.ReaderProfile.get(id);
        if (!cancelled) setProfile(record || null);
      } catch {
        if (!cancelled) setProfile(null);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return {
    userId: user?.id || null,
    isAuthenticated,
    profileId: profile?.id || null,
    nickname: profile?.nickname || null,
    loading,
  };
}