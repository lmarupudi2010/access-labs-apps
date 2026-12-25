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
  how_used_required: "Please add a short comment.",
  rate_limited: "That is a few too many notes for now — please try again later.",
  not_found: "We could not find this printable. Please reload the page.",
};

// A light feedback card under a printable: a star rating and a few words about
// how the sheet was used. No account is needed, and no contact details are
// collected. The page may give the heading and the comment field's wording, so
// the same card reads for a teacher's class or for a parent at home.
export default function PrintableFeedbackForm({
  printableType,
  printableId,
  printableTitle,
  heading = "How did this work in your class?",
  intro = "Rate the sheet and tell us how you used it — it helps other teachers and tells us what to make next. No account needed.",
  commentLabel = "How you used it",
  commentPlaceholder = "e.g. We used the fire-safety sheet as a whole-class warm-up, then sent it home in folders.",
}) {
  const [rating, setRating] = useState(0);
  const [howUsed, setHowUsed] = useState("");
  const [name, setName] = useState("");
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
    if (howUsed.trim().length < 10) {
      setError(MESSAGES.how_used_required);
      return;
    }
    setError("");
    setSending(true);
    try {
      const res = await base44.functions.invoke("submitPrintableFeedback", {
        printableType,
        printableId,
        printableTitle,
        rating,
        howUsed: howUsed.trim(),
        name: name.trim(),
        website: "", // honeypot, always empty for a person
      });
      const data = res?.data || {};
      if (data.error) {
        setError(MESSAGES[data.error] || "Something went wrong. Please try again.");
        return;
      }
      setSent(true);
      setRating(0);
      setHowUsed("");
      setName("");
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
            <p className="mt-1 text-muted-foreground">Your note has been sent to us — we read every one.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-12 rounded-2xl border border-border bg-card p-6 soft-shadow md:p-8">
      <h2 className="font-display text-2xl font-extrabold text-foreground">{heading}</h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">{intro}</p>

      <form onSubmit={submit} className="mt-6 grid gap-5">
        <div>
          <Label className="mb-2 block">Your rating</Label>
          <StarInput value={rating} onChange={setRating} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="printable-feedback-used">{commentLabel}</Label>
          <Textarea
            id="printable-feedback-used"
            value={howUsed}
            onChange={(event) => setHowUsed(event.target.value)}
            rows={4}
            maxLength={1500}
            placeholder={commentPlaceholder}
          />
        </div>

        <div className="grid max-w-sm gap-2">
          <Label htmlFor="printable-feedback-name">First name (optional)</Label>
          <Input
            id="printable-feedback-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder="Shown with your note if you like"
          />
        </div>

        {/* Hidden from people, filled by bots. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        {error && <p className="text-sm font-semibold text-destructive" role="alert">{error}</p>}

        <div>
          <Button type="submit" disabled={sending} className="rounded-xl">
            {sending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</> : "Send feedback"}
          </Button>
        </div>
      </form>
    </section>
  );
}