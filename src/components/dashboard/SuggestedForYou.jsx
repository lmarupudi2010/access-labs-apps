import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { listProfiles } from "@/lib/readerProfiles";
import { fetchUpNext } from "@/lib/upNext";
import SuggestedBookTile from "@/components/dashboard/SuggestedBookTile";

const MAX_CHILDREN = 4;
const RAIL_STEP = 520;

// "Suggested for You": one rail built from every child's own reading path.
// Each child's picks are computed on the server (reading level, age band,
// finished stories, end-of-story checks, series continuity and what the parent
// has unlocked), then interleaved so one child never fills the whole shelf.
export default function SuggestedForYou() {
  const [state, setState] = useState({ loading: true, items: [], children: 0 });
  const railRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const profiles = (await listProfiles().catch(() => [])).slice(0, MAX_CHILDREN);
      if (!alive) return;
      if (profiles.length === 0) {
        setState({ loading: false, items: [], children: 0 });
        return;
      }

      const paths = await Promise.all(profiles.map((profile) => fetchUpNext(profile.id)));
      if (!alive) return;

      const seen = new Set();
      const perChild = paths.map((path, index) => {
        const profile = path?.profile || profiles[index] || {};
        const child = {
          nickname: profile.nickname || "your reader",
          ageBand: profile.ageBand || null,
        };
        return (path?.picks || [])
          .filter((pick) => pick && pick.id)
          .map((pick) => ({ pick, child }));
      });

      const items = [];
      for (let round = 0; round < 3; round += 1) {
        perChild.forEach((picks) => {
          const entry = picks[round];
          if (!entry || seen.has(entry.pick.id)) return;
          seen.add(entry.pick.id);
          items.push(entry);
        });
      }

      setState({ loading: false, items, children: profiles.length });
    })();
    return () => {
      alive = false;
    };
  }, []);

  const scrollRail = (direction) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * RAIL_STEP, behavior: "smooth" });
  };

  const { loading, items, children } = state;

  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Sparkles className="h-5 w-5 text-accent" /> Suggested for You
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {children === 0
              ? "Add a reader profile above and we will suggest stories for their age band."
              : "Picked from each child's age band and the stories they have already read."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 2 && (
            <>
              <button
                type="button"
                onClick={() => scrollRail(-1)}
                aria-label="Previous suggestions"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRail(1)}
                aria-label="More suggestions"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
          <Link to="/Catalog/Books" className="text-sm font-semibold text-primary hover:underline">
            All books
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-80 w-[210px] shrink-0 rounded-2xl bg-muted animate-pulse sm:w-[236px]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <Sparkles className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-muted-foreground">
            {children === 0
              ? "No child profiles yet. Add one above to get suggestions for their age band."
              : "No new picks right now, every story we would suggest is already started."}
          </p>
          <Link
            to="/Catalog/Books"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Browse books
          </Link>
        </div>
      ) : (
        <div
          ref={railRef}
          className="hide-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0"
        >
          {items.map(({ pick, child }) => (
            <SuggestedBookTile key={pick.id} pick={pick} child={child} />
          ))}
        </div>
      )}
    </section>
  );
}