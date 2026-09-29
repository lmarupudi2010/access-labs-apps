import React, { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { getBookReadCount, formatReads } from "@/lib/bookReadEvents";

// Social proof on the book detail page: the real number of times readers have
// opened this book. Renders nothing at all when there are no recorded reads —
// never a placeholder or fabricated number.
export default function BookReadsCounter({ bookId }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const total = await getBookReadCount(bookId);
      if (!cancelled) setCount(total);
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  if (!count) return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <BookOpen className="w-4 h-4" />
      <span className="font-semibold text-foreground">
        {Number(count).toLocaleString()}
      </span>
      <span>{formatReads(count).split(" ").slice(1).join(" ")}</span>
    </span>
  );
}