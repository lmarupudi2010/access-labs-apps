import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { StarInput } from "@/components/reviews/StarRating";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Loader2 } from "lucide-react";

const MESSAGES = {
  rating_required: "Please choose a star rating first.",
  comment_required: "Please add a few words about how it went.",
  rate_limited: "That is a few too many notes for now — please try again later.",
  not_found: "We could not find this coloring book. Please reload the page.",
};

// A quick feedback card under a coloring book: a star rating and the parent's
// own words about their child's experience with the printables. No account and
// no contact details, and the note goes to us for review rather than straight
// onto the page.
export default function ColoringBookFeedback({ book }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [parentName, setParentName] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    if (!rating) {
      setError(MESSAGES.rating_required);
      return;
    }
    if (comment.trim().length < 5) {
      setError(MESSAGES.comment_required);
      return;
    }
    setError("");
    setSending(true);
    try {
      const res = await base44.functions.invoke("submitColoringBookFeedback", {
        bookId: book.id,
        rating,
        comment: comment.trim(),
        parentName: parentName.trim(),
        website: "", // honeypot, always empty for a person
      });
      const data = res?.data || {};
      if (data.error) {
        setError(MESSAGES[data.error] || "Something went wrong. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <section className="mt-12 rounded-2xl border border-border bg-card p-6 soft-shadow md:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-extrabold text-foreground">Thank you</h2>
            <p className="mt-1 text-muted-foreground">
              Your note helps us make the next activity book better for little hands.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-12 rounded-2xl border border-border bg-card p-6 soft-shadow md:p-8">
      <h2 className="font-display text-2xl font-extrabold text-foreground">How did it go?</h2>
      <p className="mt-2 text-muted-foreground">
        Leave a star rating and a quick note about your child's favorite coloring pages.
      </p>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-foreground">Your rating</span>
          <StarInput value={rating} onChange={(value) => {
            setRating(value);
            setError("");
          }} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="coloring-feedback-comment">Which coloring pages did your child love?</Label>
          <Textarea
            id="coloring-feedback-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="A sentence or two about the pages they loved most."
            maxLength={600}
            rows={3}
          />
        </div>

        <div className="flex flex-col gap-2 sm:max-w-xs">
          <Label htmlFor="coloring-feedback-name">First name (optional)</Label>
          <Input
            id="coloring-feedback-name"
            value={parentName}
            onChange={(event) => setParentName(event.target.value)}
            maxLength={60}
            autoComplete="given-name"
          />
        </div>

        {/* Invisible to people, filled in by bots. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {error ? (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        ) : null}

        <div>
          <Button type="submit" disabled={sending} className="rounded-2xl font-semibold">
            {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {sending ? "Sending…" : "Share feedback"}
          </Button>
        </div>
      </form>
    </section>
  );
}