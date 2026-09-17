import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

export function useSiteSetting() {
  const [setting, setSetting] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    base44.entities.SiteSetting
      .list()
      .then((rows) => {
        if (!cancelled) {
          setSetting(rows[0] || null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSetting(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { setting, loading };
}