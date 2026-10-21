import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { StarInput } from "@/components/reviews/StarRating";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// Reviews come from verified readers only — a Read-Along Club member, a family who
// bought a title, or a reader who finished a read-along. The server decides that and
// sets the verified flag, so this form never writes a review itself.
export default function ReviewForm({ targetType, targetId, onSubmitted }) {
  const { toast } = useToast();
  const { user, isLoadingAuth } = useAuth();
  const [eligible, setEligible] = useState(null); // null = still checking
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [readingTip, setReadingTip] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const shell = "rounded-2xl border border-border bg-card p-6 soft-shadow space-y-4 h-fit";

  // Ask the server first: readers without a verified access record are told how to
  // become one instead of being handed a form that always fails.
  useEffect(() => {
    if (!user) {
      setEligible(null);
      return;
    }
    let cancelled = false;
    setEligible(null);
    (async () => {
      try {
        const res = await base44.functions.invoke("submitReview", {
          targetType,
          targetId,
          check: true,
        });
        const data = (res && res.data) || {};
        if (!cancelled) setEligible(!!data.verified);
      } catch {
        if (!cancelled) setEligible(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, targetType, targetId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setErrors({ rating: "Please select a rating." });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke("submitReview", {
        targetType,
        targetId,
        rating,
        title: title.trim(),
        body: body.trim(),
        readingTip: readingTip.trim(),
      });
      const data = (res && res.data) || {};
      if (!data.ok) {
        setErrors({ form: data.message || "Could not submit your review." });
        return;
      }
      toast({ title: "Review submitted", description: "Thanks! It will appear once approved by our team." });
      setRating(0);
      setTitle("");
      setBody("");
      setReadingTip("");
      onSubmitted?.();
    } catch {
      setErrors({ form: "Could not submit your review. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoadingAuth) {
    return (
      <div className={shell}>
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className={shell}>
        <h3 className="text-lg font-bold text-foreground">Write a review</h3>
        <p className="text-sm text-muted-foreground">
          Reviews come from families with an account. Sign in to share what your child thought.
        </p>
        <button
          type="button"
          onClick={() => base44.auth.redirectToLogin(window.location.href)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90"
        >
          Sign in to review
        </button>
      </div>
    );
  }

  if (eligible === null) {
    return (
      <div className={shell}>
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!eligible) {
    return (
      <div className={shell}>
        <h3 className="inline-flex items-center gap-2 text-lg font-bold text-foreground">
          <BadgeCheck className="w-5 h-5 text-primary" /> Reviews come from verified readers
        </h3>
        <p className="text-sm text-muted-foreground">
          Join the Read-Along Club, or add the purchase key from your receipt, and you can review
          this right away.
        </p>
        <Link
          to="/club"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90"
        >
          Join the Club
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={shell}>
      <h3 className="text-lg font-bold text-foreground">Write a review</h3>
      <p className="text-xs text-muted-foreground">
        Reviewing as {user.full_name || user.email} &middot; verified reader
      </p>
      <div>
        <Label className="text-sm font-medium text-foreground">Your rating</Label>
        <div className="mt-1.5">
          <StarInput value={rating} onChange={setRating} />
        </div>
        {errors.rating && <p className="mt-1 text-sm text-destructive">{errors.rating}</p>}
      </div>
      <div>
        <Label htmlFor="rv-title" className="text-sm font-medium text-foreground">Title (optional)</Label>
        <Input id="rv-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5" placeholder="Sum up your review" />
      </div>
      <div>
        <Label htmlFor="rv-body" className="text-sm font-medium text-foreground">Review (optional)</Label>
        <Textarea id="rv-body" value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="mt-1.5" placeholder="What did you think?" />
      </div>
      <div>
        <Label htmlFor="rv-tip" className="text-sm font-medium text-foreground">Reading tip for other families (optional)</Label>
        <Textarea
          id="rv-tip"
          value={readingTip}
          onChange={(e) => setReadingTip(e.target.value)}
          rows={3}
          className="mt-1.5"
          placeholder="How did you read this with your child? e.g. We paused on every page to count the ants — it doubled as a counting game."
        />
      </div>
      {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60"
      >
        {submitting && <Loader2 className="w-4 h-4 animate-spin" />} Submit review
      </button>
    </form>
  );
}