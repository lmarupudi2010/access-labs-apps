import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { CACHE_KEYS, forgetCached, loadOnce } from "@/lib/visitCache";

// The site's own settings record, read once for the whole visit: the header,
// footer, every page shell and the shop all read the same copy instead of asking
// the server again on each page.
export function useSiteSetting() {
  const [state, setState] = useState({ setting: null, loading: true, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: false }));
    loadOnce(CACHE_KEYS.siteSetting, () => base44.entities.SiteSetting.list())
      .then((rows) => {
        if (cancelled) return;
        setState({ setting: (rows || [])[0] || null, loading: false, error: false });
      })
      .catch(() => {
        if (!cancelled) setState({ setting: null, loading: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return {
    ...state,
    retry: () => {
      forgetCached(CACHE_KEYS.siteSetting);
      setAttempt((n) => n + 1);
    },
  };
}