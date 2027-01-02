import React, { useEffect, useState } from "react";
import { ChevronDown, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { hasPin } from "@/lib/parentZonePin";
import { getActiveProfileId, listProfiles, setActiveProfileId } from "@/lib/readerProfiles";
import ProfileAvatar from "@/components/profiles/ProfileAvatar";
import PinPromptDialog from "@/components/profiles/PinPromptDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// The switcher shown while reading: the parent's own view, plus each child
// profile. Going INTO a child profile is one tap. Coming OUT of one needs the
// parent PIN only when a PIN already exists — otherwise it is one tap too, and
// the panel says so.
//
// `inline` sets the button among other controls instead of floating it in the
// corner of the screen.
export default function ProfileSwitcher({ onSwitch, inline = false }) {
  const { user, isAuthenticated } = useAuth();
  const [profiles, setProfiles] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [open, setOpen] = useState(false);
  const [pinSet, setPinSet] = useState(false);
  const [askPin, setAskPin] = useState(false);
  const [pendingId, setPendingId] = useState(undefined);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    let alive = true;
    const stored = getActiveProfileId();
    listProfiles()
      .then((items) => {
        if (!alive) return;
        setProfiles(items);
        // Only trust a stored id that is one of this account's own profiles.
        const known = items.some((p) => p.id === stored);
        if (stored && !known) setActiveProfileId(null);
        setActiveId(known ? stored : null);
      })
      .catch(() => alive && setProfiles([]));
    hasPin().then((value) => alive && setPinSet(value));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, user?.id]);

  if (!isAuthenticated || profiles.length === 0) return null;

  const active = profiles.find((p) => p.id === activeId) || null;
  const leavingChild = Boolean(active);

  const apply = (profileId) => {
    setActiveProfileId(profileId || null);
    setActiveId(profileId || null);
    setOpen(false);
    setAskPin(false);
    onSwitch?.();
  };

  const choose = (profileId) => {
    if ((profileId || null) === (activeId || null)) {
      setOpen(false);
      return;
    }
    // Leaving a child's profile is the only move a PIN can guard.
    if (leavingChild && pinSet) {
      setPendingId(profileId || null);
      setAskPin(true);
      return;
    }
    apply(profileId);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2 rounded-full border border-border text-xs font-bold text-foreground ${
          inline
            ? "shrink-0 bg-white/70 px-2.5 py-1"
            : "fixed bottom-3 left-3 z-40 bg-card/95 px-3 py-2 shadow-lg backdrop-blur"
        }`}
        aria-haspopup="dialog"
      >
        {active ? (
          <ProfileAvatar avatarKey={active.avatarKey} className="w-6 h-6" />
        ) : (
          <Users className="w-4 h-4 text-primary" />
        )}
        <span className="max-w-[7rem] truncate">{active ? active.nickname : "Parent view"}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Who is reading?</DialogTitle>
            <DialogDescription>
              Progress, sessions, favourites and badges are kept separately for each profile.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => choose(null)}
              className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left ${
                !activeId ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              }`}
            >
              <span className="w-9 h-9 rounded-full bg-primary/10 inline-flex items-center justify-center">
                <Users className="w-4 h-4 text-primary" />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-bold text-foreground">Parent view</span>
                <span className="block text-xs text-muted-foreground">Your own reading</span>
              </span>
            </button>

            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => choose(profile.id)}
                className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left ${
                  activeId === profile.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                }`}
              >
                <ProfileAvatar avatarKey={profile.avatarKey} className="w-9 h-9" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-foreground truncate">{profile.nickname}</span>
                  <span className="block text-xs text-muted-foreground">{profile.ageBand}</span>
                </span>
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            {leavingChild
              ? pinSet
                ? "Switching back needs your parent PIN."
                : "No PIN is set — switching back to the parent view takes one click."
              : "Choose a child profile to read as them."}
          </p>
        </DialogContent>
      </Dialog>

      <PinPromptDialog
        open={askPin}
        onOpenChange={setAskPin}
        onVerified={() => {
          apply(pendingId ?? null);
          setPendingId(undefined);
        }}
      />
    </>
  );
}