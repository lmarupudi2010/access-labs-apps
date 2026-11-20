import { useEffect, useRef } from "react";
import { pageNarrationSeconds } from "@/lib/selfPace";

// Read by Myself pacing, shared by the reader and the classroom projector: the
// page turns itself when its narration would have finished. The timer restarts
// on every page, so a page is never cut short and never left up too long.
export default function useSelfPace({ page, active, rate = 1, onTurn }) {
  const turnRef = useRef(onTurn);

  useEffect(() => {
    turnRef.current = onTurn;
  });

  useEffect(() => {
    if (!active || !page) return undefined;
    const seconds = pageNarrationSeconds(page, rate);
    if (!(seconds > 0)) return undefined;
    const timer = setTimeout(() => turnRef.current?.(), seconds * 1000);
    return () => clearTimeout(timer);
  }, [page, active, rate]);
}