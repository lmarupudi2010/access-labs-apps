import React from "react";
import { Lightbulb, BadgeCheck } from "lucide-react";
import { format } from "date-fns";
import { StarDisplay } from "@/components/reviews/StarRating";
import ReportReviewLink from "@/components/reviews/ReportReviewLink";
import { hasText } from "@/lib/homeUtils";

export default function ReviewList({ reviews }) {
  if (!reviews || reviews.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center text-muted-foreground">
        No reviews yet. Be the first to share your thoughts.
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {reviews.map((r) => (
        <div key={r.id} className="rounded-2xl border border-border bg-card p-5 soft-shadow">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                {(r.reviewerName || "A").charAt(0).toUpperCase()}
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-foreground text-sm">{r.reviewerName}</span>
                  {r.verified_purchase ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold">
                      <BadgeCheck className="w-3 h-3" /> Verified purchase
                    </span>
                  ) : r.is_verified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] font-bold">
                      <BadgeCheck className="w-3 h-3" /> Verified reader
                    </span>
                  ) : null}
                </div>
                {r.created_date && (
                  <div className="text-xs text-muted-foreground">{format(new Date(r.created_date), "MMM d, yyyy")}</div>
                )}
              </div>
            </div>
            <StarDisplay value={r.rating} />
          </div>
          {hasText(r.title) && <div className="mt-3 font-bold text-foreground">{r.title}</div>}
          {hasText(r.body) && <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{r.body}</p>}
          {hasText(r.readingTip) && (
            <div className="mt-3 rounded-xl border border-accent/40 bg-accent/10 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground/70">
                <Lightbulb className="w-3.5 h-3.5 text-accent" /> Parent tip
              </div>
              <p className="mt-1 text-sm text-foreground/85 leading-relaxed">{r.readingTip}</p>
            </div>
          )}
          <div className="mt-3 flex justify-end">
            <ReportReviewLink review={r} />
          </div>
        </div>
      ))}
    </div>
  );
}