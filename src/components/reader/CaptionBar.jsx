import React from "react";

// Captions for narrated content. The reader narrates the story itself, so the
// caption strip carries the sentence being spoken as plain, high-contrast text —
// a deaf or hard-of-hearing reader can follow the narration without hearing it.
// It never covers the story page: it sits above the control bar.
export default function CaptionBar({ text, visible, lifted = false }) {
  if (!visible || !text) return null;
  // `lifted` clears the large page-turn buttons when that method is chosen, and
  // sits inside the space the reader reserves below the page, so a caption never
  // covers the story itself.
  const offset = lifted ? "bottom-52 md:bottom-60" : "bottom-40 md:bottom-44";
  return (
    <div
      className={`reader-floatbar fixed left-1/2 -translate-x-1/2 ${offset} z-30 w-[92%] max-w-2xl rounded-2xl px-5 py-3 text-center`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="reader-meta block text-[#A8842F] mb-1">Captions</span>
      <p className="text-[#1C2B2B] text-base md:text-lg leading-snug font-medium">{text}</p>
    </div>
  );
}