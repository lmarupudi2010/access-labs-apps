import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyNoindex } from "@/lib/seo";

// Pages that are for people, not search results: signing in, registering, paying
// and redeeming a code. Each says "noindex, follow" while it is open and goes
// back to normal indexing when the visitor moves on.
const NOINDEX_PATHS = new Set(["/login", "/register", "/checkout", "/redeem"]);

export default function NoindexPaths() {
  const { pathname } = useLocation();
  const path = String(pathname || "").toLowerCase().replace(/\/+$/, "") || "/";
  const hidden = NOINDEX_PATHS.has(path);

  useEffect(() => (hidden ? applyNoindex() : undefined), [hidden]);

  return null;
}