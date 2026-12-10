import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  basketCount,
  basketTotal,
  lineKey,
  MAX_QUANTITY,
  readBasket,
  saveBasket,
} from "@/lib/basket";

// One basket for the whole app: the header's count, every "Add to basket"
// control and the basket page read the same list, and it is kept on this
// device so a visitor can fill it before signing in.
const BasketContext = createContext(null);

export default function BasketProvider({ children }) {
  const [lines, setLines] = useState(() => readBasket());

  useEffect(() => {
    saveBasket(lines);
  }, [lines]);

  const add = useCallback((item, quantity = 1) => {
    const kind = String(item?.kind || "");
    const id = String(item?.id || "").trim();
    if (!kind || !id) return;
    const key = lineKey(kind, id);
    setLines((current) => {
      const found = current.find((line) => lineKey(line.kind, line.id) === key);
      if (found) {
        return current.map((line) =>
          lineKey(line.kind, line.id) === key
            ? { ...line, quantity: Math.min(MAX_QUANTITY, line.quantity + Math.max(1, Number(quantity) || 1)) }
            : line
        );
      }
      return [
        ...current,
        {
          kind,
          id,
          quantity: Math.min(MAX_QUANTITY, Math.max(1, Number(quantity) || 1)),
          title: String(item?.title || "").trim(),
          imageUrl: String(item?.imageUrl || "").trim(),
          href: String(item?.href || "").trim(),
          unitPrice: Number(item?.unitPrice) > 0 ? Number(item.unitPrice) : 0,
        },
      ];
    });
  }, []);

  const remove = useCallback((kind, id) => {
    const key = lineKey(kind, id);
    setLines((current) => current.filter((line) => lineKey(line.kind, line.id) !== key));
  }, []);

  const setQuantity = useCallback((kind, id, quantity) => {
    const key = lineKey(kind, id);
    const next = Math.min(MAX_QUANTITY, Math.max(1, Math.floor(Number(quantity) || 1)));
    setLines((current) =>
      current.map((line) =>
        lineKey(line.kind, line.id) === key ? { ...line, quantity: next } : line
      )
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const has = useCallback(
    (kind, id) => lines.some((line) => lineKey(line.kind, line.id) === lineKey(kind, id)),
    [lines]
  );

  const value = useMemo(
    () => ({
      lines,
      count: basketCount(lines),
      total: basketTotal(lines),
      add,
      remove,
      setQuantity,
      clear,
      has,
    }),
    [lines, add, remove, setQuantity, clear, has]
  );

  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket() {
  const context = useContext(BasketContext);
  if (!context) throw new Error("useBasket must be used inside BasketProvider");
  return context;
}