import { useCallback, useEffect, useState } from "react";

const AUTO_ADVANCE_MS = 6000;

// One cover at a time, turning on a fixed clock. The turn never waits for the
// next cover to finish downloading: the outgoing cover stays painted underneath
// until the incoming one has loaded, so the stage is never empty and a slow or
// broken image can never freeze the rotation.
export default function useHeroBookSlideshow(books, paused) {
  const [state, setState] = useState({ index: 0, previous: null });
  const [loaded, setLoaded] = useState({});
  const count = books.length;
  const currentIndex = count ? Math.min(state.index, count - 1) : 0;
  const current = books[currentIndex];
  const pending = count ? (currentIndex + 1) % count : null;
  // The cover the hero opened on. Until that one has painted, the stage shows
  // its own loading state instead of an empty frame.
  const ready = !!loaded[books[0]?.id];

  const select = useCallback(
    (target) => {
      if (!count) return;
      const next = ((target % count) + count) % count;
      setState(({ index }) => {
        const shown = Math.min(index, count - 1);
        return next === shown ? { index: shown, previous: null } : { index: next, previous: shown };
      });
    },
    [count]
  );

  const markLoaded = useCallback((id) => {
    setLoaded((values) => (values[id] ? values : { ...values, [id]: true }));
  }, []);

  // One cover every six seconds. `paused` carries the manual pause and the
  // visitor's reduced-motion preference — in either case nothing turns by itself.
  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = setTimeout(() => select(currentIndex + 1), AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [count, currentIndex, paused, select]);

  const layers = [...new Set([state.previous, currentIndex, pending])]
    .filter((value) => value !== null && books[value]);
  return { current, currentIndex, previous: state.previous, layers, ready, select, markLoaded };
}