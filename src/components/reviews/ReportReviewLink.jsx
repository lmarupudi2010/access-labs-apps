import React, { useState } from "react";
import { base44 } from "@/api/base44Client";

// "Report" under a review: writes a ReviewReport row the admin checks in Admin → Reviews.
export default function ReportReviewLink({ review }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState("idle"); // idle | saving | done | limited | error

  const submit = async (e) => {
    e.preventDefault();
    setState("saving");
    try {
      // Sent through submitReviewReport, which files the report with the
      // reporter's own address read from their session and caps repeat reports
      // per visitor — the entity itself no longer accepts client writes.
      const res = await base44.functions.invoke("submitReviewReport", {
        reviewId: review.id,
        targetType: review.targetType,
        targetId: review.targetId,
        reviewerName: review.reviewerName || "",
        reason: reason.trim(),
        website,
      });
      const data = res.data || {};
      setState(data.error === "rate_limited" ? "limited" : data.error ? "error" : "done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return <p className="text-xs text-muted-foreground">Thanks &mdash; we&rsquo;ll take a look.</p>;
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
      >
        Report
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="w-full sm:w-72 space-y-2 text-left">
      <input
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="What's wrong with this review? (optional)"
        aria-label="Reason for reporting this review"
        className="w-full px-3 py-2 rounded-xl border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      />
      {/* Hidden from people; bots fill it in and the server drops the submission. */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={state === "saving"}
          className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-60"
        >
          {state === "saving" ? "Sending…" : "Send report"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          Cancel
        </button>
      </div>
      {state === "limited" && (
        <p className="text-xs text-destructive">Too many reports from here just now &mdash; please try again later.</p>
      )}
      {state === "error" && <p className="text-xs text-destructive">That didn&rsquo;t send &mdash; please try again.</p>}
    </form>
  );
}