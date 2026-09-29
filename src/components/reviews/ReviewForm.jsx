import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { StarInput } from "@/components/reviews/StarRating";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ReviewForm({ targetType, targetId, onSubmitted }) {
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [reviewerName, setReviewerName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [readingTip, setReadingTip] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!rating) errs.rating = "Please select a rating.";
    if (!reviewerName.trim()) errs.reviewerName = "Your name is required.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      await base44.entities.Review.create({
        targetType,
        targetId,
        rating,
        reviewerName: reviewerName.trim(),
        title: title.trim(),
        body: body.trim(),
        readingTip: readingTip.trim(),
        isApproved: false,
      });
      toast({ title: "Review submitted", description: "Thanks! It will appear once approved by our team." });
      setRating(0);
      setReviewerName("");
      setTitle("");
      setBody("");
      setReadingTip("");
      setErrors({});
      onSubmitted?.();
    } catch (err) {
      toast({ title: "Could not submit", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 soft-shadow space-y-4 h-fit">
      <h3 className="text-lg font-bold text-foreground">Write a review</h3>
      <div>
        <Label className="text-sm font-medium text-foreground">Your rating</Label>
        <div className="mt-1.5">
          <StarInput value={rating} onChange={setRating} />
        </div>
        {errors.rating && <p className="mt-1 text-sm text-destructive">{errors.rating}</p>}
      </div>
      <div>
        <Label htmlFor="rv-name" className="text-sm font-medium text-foreground">Name</Label>
        <Input id="rv-name" value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} className="mt-1.5" placeholder="Your name" />
        {errors.reviewerName && <p className="mt-1 text-sm text-destructive">{errors.reviewerName}</p>}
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