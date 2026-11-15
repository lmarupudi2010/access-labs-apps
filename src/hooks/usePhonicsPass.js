import { useCallback, useEffect, useState } from "react";
import { checkPhonicsPass } from "@/lib/phonicsPass";

// Whether this browser holds a live Learn to Read pass. Everything starts as
// "checking" so a page never flashes the lock screen at a reader who is already
// inside their seven days.
export default function usePhonicsPass() {
  const [state, setState] = useState({ status: "checking", daysLeft: 0, expiresAt: null });

  const refresh = useCallback(async () => {
    const res = await checkPhonicsPass();
    setState(
      res.active
        ? { status: "unlocked", daysLeft: res.daysLeft || 0, expiresAt: res.expiresAt || null }
        : { status: "locked", daysLeft: 0, expiresAt: null }
    );
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}