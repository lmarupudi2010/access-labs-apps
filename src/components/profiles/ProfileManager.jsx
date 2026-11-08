import React, { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import {
  getActiveProfileId,
  listProfiles,
  setActiveProfileId,
} from "@/lib/readerProfiles";
import ProfileAvatar from "@/components/profiles/ProfileAvatar";
import ProfileForm from "@/components/profiles/ProfileForm";
import ProfileReadingPanel from "@/components/profiles/ProfileReadingPanel";
import DeleteProfileDialog from "@/components/profiles/DeleteProfileDialog";

// Child profiles live here, inside the parent's own dashboard. Each one holds a
// nickname, a picture and an age band — nothing more.
export default function ProfileManager() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let alive = true;
    listProfiles()
      .then((items) => {
        if (!alive) return;
        setProfiles(items);
        setSelectedId(items[0]?.id || null);
      })
      .catch(() => alive && setProfiles([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const selected = profiles.find((p) => p.id === selectedId) || null;

  const handleCreated = (profile) => {
    setProfiles((current) => [...current, profile]);
    setSelectedId(profile.id);
  };

  const handleDeleted = (profile) => {
    setProfiles((current) => current.filter((p) => p.id !== profile.id));
    setSelectedId((current) => (current === profile.id ? null : current));
    if (getActiveProfileId() === profile.id) setActiveProfileId(null);
    setDeleting(null);
  };

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xl font-extrabold text-foreground">Child profiles</h2>
          <p className="text-sm text-muted-foreground">
            A profile holds a nickname, one picture and an age band. No email, no birthday, no photo.
          </p>
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          {profiles.length} of 4 profiles
        </span>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading profiles…
        </p>
      ) : (
        <div className="space-y-4">
          {profiles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {profiles.map((profile) => {
                const active = profile.id === selectedId;
                return (
                  <div
                    key={profile.id}
                    className={`rounded-2xl border bg-card p-3 flex items-center gap-3 ${
                      active ? "border-primary ring-1 ring-primary/20" : "border-border"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(profile.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                      aria-pressed={active}
                    >
                      <ProfileAvatar avatarKey={profile.avatarKey} className="w-10 h-10" />
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-foreground truncate">
                          {profile.nickname}
                        </span>
                        <span className="block text-xs text-muted-foreground">{profile.ageBand}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(profile)}
                      aria-label={`Delete ${profile.nickname}`}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <ProfileForm profileCount={profiles.length} onCreated={handleCreated} />

          {selected ? (
            <ProfileReadingPanel profile={selected} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No child profiles yet. Add one to keep a separate reading history for each child.
            </p>
          )}
        </div>
      )}

      <DeleteProfileDialog
        profile={deleting}
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        onDeleted={handleDeleted}
      />
    </section>
  );
}