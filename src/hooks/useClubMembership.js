import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { usePreviewCountry } from "@/lib/previewMode";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// The signed-in family's Read-Along Club membership. Reads only the caller's own row
// (nobody can see another family's key) and re-checks a key older than 7 days when the
// member opens a read-along — `membershipLost` flips true if it is no longer active.
export default function useClubMembership({ autoReverify = false } = {}) {
  const { user, isAuthenticated } = useAuth();
  const preview = usePreviewCountry();
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [membershipLost, setMembershipLost] = useState(false);

  const load = useCallback(async () => {
    // An admin previewing as a visitor sees no Club status — exactly the locked state a
    // customer without a membership sees.
    if (preview || !isAuthenticated || !user?.email) {
      setMember(null);
      setLoading(false);
      return null;
    }
    try {
      const rows = await base44.entities.ClubMember.filter({ user_email: user.email });
      const found = rows && rows[0] ? rows[0] : null;
      setMember(found);
      return found;
    } catch {
      setMember(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.email, preview]);

  useEffect(() => {
    load();
  }, [load]);

  const verify = useCallback(
    async (licenseKey) => {
      setChecking(true);
      try {
        const res = await base44.functions.invoke("verifyClubKey", { licenseKey });
        const data = (res && res.data) || {};
        await load();
        return data;
      } finally {
        setChecking(false);
      }
    },
    [load]
  );

  // One re-check per stale key per session: the stamp stops a key that stays stale
  // (for example before the Club's product id is configured) from looping.
  const [recheckedFor, setRecheckedFor] = useState(null);

  useEffect(() => {
    if (!autoReverify || !member || member.status !== "active" || !member.license_key) return;
    const checked = Date.parse(member.last_checked || "");
    if (Number.isFinite(checked) && Date.now() - checked < WEEK_MS) return;
    const stamp = `${member.id}:${member.last_checked || ""}`;
    if (recheckedFor === stamp) return;
    setRecheckedFor(stamp);
    (async () => {
      try {
        const data = await verify(member.license_key);
        if (data && data.active === false) setMembershipLost(true);
      } catch {
        /* keep the membership as it is — the server still gates the content */
      }
    })();
  }, [autoReverify, member, recheckedFor, verify]);

  return {
    member,
    isActive: !!member && member.status === "active",
    membershipLost,
    loading,
    checking,
    verify,
    refresh: load,
  };
}