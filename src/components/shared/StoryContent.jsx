import React, { useEffect, useState } from "react";
import { hasText } from "@/lib/homeUtils";
import { sanitizeHtml } from "@/lib/sanitize";

function isUrl(s) {
  return typeof s === "string" && /^https?:\/\//.test(s.trim());
}

// Renders a book's storyText. For most books this is inline HTML; for the one
// oversized anthology the field holds a public file URL, which we fetch and
// render so the story reads the same as any other book.
export default function StoryContent({ storyText }) {
  const [fetched, setFetched] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isUrl(storyText)) return;
    let cancelled = false;
    setLoading(true);
    setError(false);
    setFetched(null);
    (async () => {
      try {
        const res = await fetch(storyText);
        if (!res.ok) throw new Error("Failed to load story");
        const html = await res.text();
        if (!cancelled) setFetched(html);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storyText]);

  if (!hasText(storyText)) return null;

  if (isUrl(storyText)) {
    if (loading) {
      return <p className="rich-body max-w-3xl text-muted-foreground">Loading story…</p>;
    }
    if (error || !fetched) {
      return <p className="rich-body max-w-3xl text-muted-foreground">This story could not be loaded.</p>;
    }
    return <div className="rich-body max-w-3xl" dangerouslySetInnerHTML={{ __html: sanitizeHtml(fetched) }} />;
  }

  return <div className="rich-body max-w-3xl" dangerouslySetInnerHTML={{ __html: sanitizeHtml(storyText) }} />;
}