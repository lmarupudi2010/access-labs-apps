import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

// The signed-in buyer's own purchase rows. The Shop and the digital catalogue show many paid
// cards at once, so the rows are loaded ONCE per page and shared: every card reads the same
// list, and a refresh republishes it to all of them. A checkout session abandoned more than
// `PENDING_WINDOW_MS` ago stops counting as "being confirmed", so a card can never get stuck
// waiting on a payment that was never completed.
const PENDING_WINDOW_MS = 30 * 60 * 1000;

let cache = { userId: null, rows: null };
const listeners = new Set();

function currentUserId(user) {
  return user?.id ?? null;
}

function publish(userId, rows) {
  cache = { userId, rows };
  listeners.forEach((listener) => listener(rows));
}

export function useMyPurchases() {
  const { user } = useAuth();
  const userId = currentUserId(user);
  const [rows, setRows] = useState(() => (cache.userId === userId ? cache.rows : null));

  const load = useCallback(async () => {
    if (!userId) {
      publish(null, []);
      return;
    }
    try {
      const page = await base44.entities.Base44Purchase.filter(
        { appUserId: userId },
        { sort: "-created_date", limit: 100 }
      );
      publish(userId, page.items || []);
    } catch {
      publish(userId, cache.userId === userId && cache.rows ? cache.rows : []);
    }
  }, [userId]);

  useEffect(() => {
    const listener = (next) => setRows(next);
    listeners.add(listener);
    if (cache.userId === userId && cache.rows) setRows(cache.rows);
    else load();
    return () => {
      listeners.delete(listener);
    };
  }, [load, userId]);

  const owned = useCallback(
    (productId) => (rows || []).some((p) => p.productId === productId && p.status === "paid"),
    [rows]
  );

  const pending = useCallback(
    (productId) =>
      (rows || []).some((p) => {
        if (p.productId !== productId || p.status !== "pending") return false;
        const started = new Date(p.created_date || 0).getTime();
        return Number.isFinite(started) && Date.now() - started < PENDING_WINDOW_MS;
      }),
    [rows]
  );

  return { rows, owned, pending, refresh: load };
}