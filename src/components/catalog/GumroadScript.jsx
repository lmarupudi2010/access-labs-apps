import { useEffect } from "react";

// The Gumroad overlay script powers the "gumroad-button" links (overlay checkout).
// Only the pages that sell through Gumroad render this, and it is fetched once per visit.
const GUMROAD_SRC = "https://gumroad.com/js/gumroad.js";
let requested = false;

export default function GumroadScript() {
  useEffect(() => {
    if (requested || document.querySelector(`script[src="${GUMROAD_SRC}"]`)) return;
    requested = true;
    const script = document.createElement("script");
    script.src = GUMROAD_SRC;
    script.async = true;
    document.body.appendChild(script);
  }, []);

  return null;
}