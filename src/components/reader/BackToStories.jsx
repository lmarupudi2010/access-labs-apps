import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

// The one way out of a book: back to the stories list. Every in-book screen
// carries it — the cover chooser, the page reader, and the loading, locked,
// error and not-ready states — so a reader is never stranded inside a book with
// only the browser's Back, and leaving never lands on a book page.
export const STORIES_PATH = "/read";

const BASE =
  "inline-flex items-center gap-1.5 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A6A]/40";

const VARIANTS = {
  // In the reader's own header, beside the book's title.
  bar: "reader-ghost shrink-0 rounded-full px-2.5 py-1 text-[13px] text-[#1C2B2B]",
  // Standing alone on a full screen: the cover chooser, locked, error, not ready.
  button:
    "rounded-xl border border-[#1C2B2B]/15 bg-white/90 px-4 py-2.5 text-sm text-[#1C2B2B] shadow-sm hover:bg-white",
};

export default function BackToStories({ variant = "bar", className = "" }) {
  // A header has the title beside it, so it shortens on a phone; a screen of its
  // own always spells the way out in full.
  const full = variant !== "bar";

  return (
    <Link
      to={STORIES_PATH}
      aria-label="Back to stories"
      className={`${BASE} ${VARIANTS[variant] || VARIANTS.bar} ${className}`}
    >
      <ArrowLeft className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
      {full ? (
        <span>Back to stories</span>
      ) : (
        <>
          <span className="sm:hidden">Back</span>
          <span className="hidden sm:inline">Back to stories</span>
        </>
      )}
    </Link>
  );
}