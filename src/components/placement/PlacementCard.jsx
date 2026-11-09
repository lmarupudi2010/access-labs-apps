import React, { useEffect, useState } from "react";
import { Compass } from "lucide-react";
import { listProfiles } from "@/lib/readerProfiles";
import { levelLabel, clampLevel } from "@/lib/readingLevels";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import PlacementCheckDialog from "@/components/placement/PlacementCheckDialog";

// "Find my child's level" on the parent dashboard: one row per child profile
// with the level they have been placed at, and a button that opens the short
// reading check for that child.
export default function PlacementCard() {
  const [profiles, setProfiles] = useState(null);
  const [openProfile, setOpenProfile] = useState(null);

  const reload = () =>
    listProfiles()
      .then(setProfiles)
      .catch(() => setProfiles([]));

  useEffect(() => {
    reload();
  }, []);

  if (!profiles || profiles.length === 0) return null;

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6 soft-shadow">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Compass className="h-5 w-5 text-primary" /> Find my child's level
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Three short stories, read aloud or read together, with two picture questions after each. It takes
            about three minutes and places the child on the same 1–12 scale as our books.
          </p>
        </div>
      </div>

      <ul className="mt-5 space-y-3">
        {profiles.map((profile) => {
          const level = clampLevel(profile.reading_level);
          return (
            <li
              key={profile.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3"
            >
              <div className="min-w-0">
                <p className="font-bold text-foreground">{profile.nickname}</p>
                {level ? (
                  <p className="text-xs text-muted-foreground">
                    {levelLabel(level)}
                    {profile.placed_on ? ` · placed ${profile.placed_on}` : ""}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">No level placed yet.</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                {level > 0 && <ReadingLevelBadge level={level} />}
                <button
                  type="button"
                  onClick={() => setOpenProfile(profile)}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {level ? "Find the level again" : "Find my child's level"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <PlacementCheckDialog
        profile={openProfile}
        open={Boolean(openProfile)}
        onClose={() => setOpenProfile(null)}
        onSaved={() => reload()}
      />
    </section>
  );
}