import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Undo2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { awardCompletionBadge } from "@/lib/badges";
import { awardProfileBadges, getActiveProfileId } from "@/lib/readerProfiles";

// Lets a parent mark a book as finished (creating a FinishedBook record) and
// undo it. Each user only sees their own records (enforced by entity RLS).
export default function BookFinishButton({ bookId, bookTitle }) {
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !bookId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const profileId = getActiveProfileId() || null;
    (async () => {
      try {
        const items = await base44.entities.FinishedBook.filter(
          profileId ? { bookId, profileId } : { bookId }
        );
        if (!cancelled) setRecord(items[0] || null);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId, isAuthenticated]);

  const markFinished = async () => {
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    setBusy(true);
    try {
      const profileId = getActiveProfileId() || null;
      const res = await awardCompletionBadge(bookId, user?.id, profileId);
      // Badges for a child profile are kept on ProfileBadge, privately.
      if (profileId) await awardProfileBadges(profileId);
      const items = await base44.entities.FinishedBook.filter(
        profileId ? { bookId, profileId } : { bookId }
      );
      setRecord(items[0] || null);
      const extra = res?.newlyEarned?.length || 0;
      toast({
        title: "Story completed!",
        description:
          extra > 0
            ? `You earned ${extra + 1} badge${extra > 1 ? "s" : ""} for "${bookTitle}"!`
            : `You earned a badge for "${bookTitle}".`,
      });
    } catch {
      toast({ title: "Couldn't save your progress", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await base44.entities.FinishedBook.delete(record.id);
      setRecord(null);
      toast({ title: "Removed from finished books" });
    } catch {
      toast({ title: "Couldn't remove", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground font-semibold">
        <Loader2 className="w-5 h-5 animate-spin" /> Checking…
      </span>
    );
  }

  if (record) {
    return (
      <div className="inline-flex items-center gap-3">
        <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 text-primary font-semibold">
          <CheckCircle2 className="w-5 h-5" /> Finished
        </span>
        <button
          type="button"
          onClick={undo}
          disabled={busy}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          <Undo2 className="w-4 h-4" /> Undo
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={markFinished}
      disabled={busy}
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
    >
      <Award className="w-5 h-5" /> Mark as Finished
    </button>
  );
}