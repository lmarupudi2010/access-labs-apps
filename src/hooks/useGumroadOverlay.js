import { useEffect, useRef } from "react";
import { loadGumroad } from "@/lib/gumroad";

// Tells the Gumroad overlay about the Buy buttons on screen.
//
// It runs once after the page (or the visible product list) has rendered, and again
// whenever the set of buy links changes — a filter, a sort or "Load More" brings new
// buttons into the page. Pages with no buy link never load the script, and one render
// never loads it twice.
//
// `urls` is one buy link or a list of them (empty strings are ignored).
export default function useGumroadOverlay(urls) {
  const list = (Array.isArray(urls) ? urls : [urls])
    .map((url) => String(url || "").trim())
    .filter(Boolean);
  const active = list.length > 0;
  const key = list.join("|");
  const loaded = useRef(null);

  useEffect(() => {
    if (!active) {
      loaded.current = null;
      return;
    }
    if (loaded.current === key) return;
    loaded.current = key;
    loadGumroad();
  }, [active, key]);
}