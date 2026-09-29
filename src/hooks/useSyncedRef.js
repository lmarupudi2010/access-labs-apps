import { useEffect, useRef } from "react";

// A ref that always holds the latest value of `value`, updated after every
// commit. Lets event-driven code (audio handlers, timers, async lookups) read
// the value in force at call time instead of a stale closure.
export default function useSyncedRef(value) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}