import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// The one membership check the app uses. Everything it reports is decided
// server-side by verifyMembership from the records Base44 Payments writes
// (UserSubscription, ClubMember, Base44Purchase) — never from anything the
// browser sends, and never from a plan field a user could edit.
//
// status: guest | none | trialing | active | ended
export function useMembership() {
  const [membership, setMembership] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("verifyMembership", {});
        if (!cancelled) setMembership(res.data || null);
      } catch {
        if (!cancelled) setMembership(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { membership, loading, isMember: !!membership?.isMember };
}

export default useMembership;