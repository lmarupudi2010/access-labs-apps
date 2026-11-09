import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpenCheck, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { loadPhonicsData, masteredSounds, progressMap, unitDone } from "@/lib/phonics";

// Learn to Read, as a parent sees it: how much of the phonics path each child
// has finished, and which sounds they have actually mastered.
export default function PhonicsProgressCard() {
  const { user } = useAuth();
  const [state, setState] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [profiles, data] = await Promise.all([base44.entities.ReaderProfile.list(), loadPhonicsData()]);
        const rows = await Promise.all(
          (profiles || []).map(async (profile) => {
            const progress = await base44.entities.PhonicsProgress.filter({ profileId: profile.id });
            const map = progressMap(progress || []);
            return {
              id: profile.id,
              nickname: profile.nickname,
              unitsDone: (data.units || []).filter((u) => unitDone(map, u.order)).length,
              sounds: masteredSounds(data.units || [], map),
              started: Object.keys(map).length > 0,
            };
          })
        );
        if (!alive) return;
        setState({ children: rows, totalUnits: (data.units || []).length });
      } catch {
        if (alive) setState({ children: [], totalUnits: 0 });
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.id]);

  if (!state || state.children.length === 0 || state.totalUnits === 0) return null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 font-extrabold text-foreground">
          <Sparkles className="w-5 h-5 text-primary" /> Learn to Read
        </h2>
        <Link to="/learn-to-read" className="text-sm font-semibold text-primary hover:underline">
          Open the phonics path
        </Link>
      </div>

      <ul className="mt-4 space-y-4">
        {state.children.map((child) => (
          <li key={child.id} className="rounded-xl bg-muted/50 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold text-foreground">{child.nickname}</p>
              <p className="text-sm font-semibold text-muted-foreground">
                {child.unitsDone} of {state.totalUnits} units completed
              </p>
            </div>

            <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary"
                style={{ width: `${Math.round((child.unitsDone / state.totalUnits) * 100)}%` }}
              />
            </div>

            {child.sounds.length > 0 ? (
              <div className="mt-3">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Sounds mastered ({child.sounds.length})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {child.sounds.map((sound) => (
                    <span
                      key={sound}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-card border border-border text-xs font-bold text-foreground"
                    >
                      <BookOpenCheck className="w-3 h-3 text-primary" /> {sound}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {child.started ? "Sounds are mastered when a whole unit is finished." : "No phonics lessons finished yet."}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}