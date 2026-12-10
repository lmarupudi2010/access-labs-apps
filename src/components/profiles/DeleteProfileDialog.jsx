import React, { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { callProfiles, PROFILE_DELETED_MESSAGE } from "@/lib/readerProfiles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

// One step, one confirmation that lists exactly what goes. Only records carrying
// this profileId are deleted; nothing else in the account is touched.
export default function DeleteProfileDialog({ profile, open, onOpenChange, onDeleted }) {
  const { toast } = useToast();
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    let alive = true;
    setCounts(null);
    setError("");
    callProfiles("counts", { profileId: profile.id })
      .then((data) => alive && setCounts(data.counts || null))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [open, profile]);

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await callProfiles("delete", { profileId: profile.id });
      onOpenChange?.(false);
      toast({ title: PROFILE_DELETED_MESSAGE });
      onDeleted?.(profile);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const lines = counts
    ? [
        ["reading progress", counts.progress],
        ["reading sessions", counts.sessions],
        ["finished books", counts.finished],
        ["saved favourites", counts.favourites],
        ["badges", counts.badges],
        ["phonics lessons", counts.phonics],
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {profile?.nickname}?</DialogTitle>
          <DialogDescription>
            This removes the profile and everything recorded under it. Nothing else in your account is
            touched.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
          {!counts && !error ? (
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking what will go…
            </span>
          ) : (
            <ul className="space-y-1 text-foreground">
              <li className="font-semibold">The profile “{profile?.nickname}”</li>
              {lines.map(([label, count]) => (
                <li key={label} className="text-muted-foreground">
                  {count} {label}
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange?.(false)} className="rounded-xl">
            Keep profile
          </Button>
          <Button
            onClick={confirm}
            disabled={busy || !counts}
            className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {busy ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1.5" />}
            Delete profile and history
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}