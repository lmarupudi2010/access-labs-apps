import { useCallback, useEffect, useState } from "react";
import { HERO_ROTATE_MS } from "@/lib/heroCovers";

const AUTO_ADVANCE_MS = HERO_ROTATE_MS;

// Keep the displayed cover until the requested cover has actually loaded.
export default function useHeroBookSlideshow(books, paused) {
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState(null);
  const [requested, setRequested] = useState(null);
  const [loaded, setLoaded] = useState({});
  const count = books.length;
  const currentIndex = Math.max(0, Math.min(index, count - 1));
  const current = books[currentIndex];
  const pending = requested ?? (count ? (currentIndex + 1) % count : null);
  const ready = !!loaded[current?.id];

  const select = useCallback((target) => {
    if (!count) return;
    const next = (target + count) % count;
    setRequested(next === currentIndex ? null : next);
  }, [count, currentIndex]);
  const markLoaded = useCallback((id) => {
    setLoaded((values) => values[id] ? values : { ...values, [id]: true });
  }, []);

  useEffect(() => {
    if (requested === null || !books[requested] || !loaded[books[requested].id]) return;
    setPrevious(currentIndex);
    setIndex(requested);
    setRequested(null);
  }, [requested, loaded, books, currentIndex]);

  // One cover every four seconds. `paused` carries the manual pause, a pointer or
  // focus on the card, and the visitor's reduced-motion preference — in any of
  // those cases nothing advances on its own.
  useEffect(() => {
    if (count < 2 || paused || !ready) return;
    const timer = setTimeout(() => select(currentIndex + 1), AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [count, currentIndex, paused, ready, select]);

  const layers = [...new Set([previous, currentIndex, pending])]
    .filter((value) => value !== null && books[value]);
  return { current, currentIndex, previous, layers, ready, select, markLoaded };
}