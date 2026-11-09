import React, { useEffect, useState } from "react";
import { Compass } from "lucide-react";
import { getActiveProfileId, listProfiles } from "@/lib/readerProfiles";
import { fetchUpNext } from "@/lib/upNext";
import UpNextTopCard from "@/components/upnext/UpNextTopCard";
import UpNextMiniCard from "@/components/upnext/UpNextMiniCard";

// The child's first row: "Up next for Leo". It only renders while a child
// profile is the one reading, so the parent's own shelf is unchanged.
export default function UpNextRow() {
  const [state, setState] = useState({ loading: true, path: null });

  useEffect(() => {
    let alive = true;
    const profileId = getActiveProfileId();
    if (!profileId) {
      setState({ loading: false, path: null });
      return () => { alive = false; };
    }
    (async () => {
      const profiles = await listProfiles().catch(() => []);
      if (!alive) return;
      if (!profiles.some((p) => p.id === profileId)) {
        setState({ loading: false, path: null });
        return;
      }
      const path = await fetchUpNext(profileId);
      if (alive) setState({ loading: false, path });
    })();
    return () => { alive = false; };
  }, []);

  const picks = state.path?.picks || [];
  if (!state.loading && picks.length === 0) return null;

  return (
    <section className="mt-8 rounded-2xl border border-border bg-secondary/40 p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Compass className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-extrabold text-foreground">
          {state.loading ? "Up next" : `Up next for ${state.path?.profile?.nickname || "you"}`}
        </h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Three stories picked from what you have read so far.</p>

      {state.loading ? (
        <div className="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="h-44 rounded-2xl bg-muted animate-pulse" />
          <div className="space-y-3">
            <div className="h-20 rounded-xl bg-muted animate-pulse" />
            <div className="h-20 rounded-xl bg-muted animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <UpNextTopCard pick={picks[0]} />
          <div className="space-y-3">
            {picks.slice(1).map((pick) => (
              <UpNextMiniCard key={pick.id} pick={pick} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}