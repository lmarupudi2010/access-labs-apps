import React from "react";

// Classroom reading tracker: one segment per page, so a child can see at a
// glance how far into the book they are and how much is left. Pages already
// read are teal, the page they are on is amber, the pages still to come stay
// pale. Long books are drawn proportionally so the row always fits a phone; the
// sentence underneath carries the real numbers, which is also what a screen
// reader announces.
export default function ReaderPageTracker({ page, total }) {
  if (!Number.isFinite(page) || !Number.isFinite(total) || total <= 0 || page <= 0) return null;

  const segments = Math.min(total, 20);
  const filled = Math.max(1, Math.round((page / total) * segments));

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-1" aria-hidden="true">
        {Array.from({ length: segments }, (_, i) => {
          const done = i < filled - 1;
          const current = i === filled - 1;
          return (
            <span
              key={i}
              className={`h-2.5 rounded-full transition-colors ${
                current ? "w-6 bg-[#E9A23B]" : done ? "w-2.5 bg-[#2D6A6A]" : "w-2.5 bg-[#1C2B2B]/15"
              }`}
            />
          );
        })}
      </div>
      <p aria-live="polite" className="reader-meta text-[#5C6B6A]">
        Page {page} of {total}
        {total - page > 0 ? ` · ${total - page} to go` : " · last page"}
      </p>
    </div>
  );
}