import React, { useEffect, useState } from "react";
import { Quote } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { StarDisplay } from "@/components/reviews/StarRating";

// Site-wide parent social proof on a book page: approved reviews of the safety
// apps and books, shown as quote cards with their star rating. The book's own
// reviews stay in its ReviewSection, so those are skipped here. Quietly hidden
// until at least one approved quote exists.
export default function ParentTestimonials({ excludeType, excludeId, limit = 3 }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await base44.entities.Review.filter(
          { isApproved: true, targetType: { $in: ["Book", "App"] }, rating: { $gte: 4 } },
          { sort: "-created_date", limit: 24 }
        );
        const rows = page?.items || page || [];
        const list = rows
          .filter((r) => !(r.targetType === excludeType && r.targetId === excludeId))
          .filter((r) => typeof r.body === "string" && r.body.trim().length > 40)
          .slice(0, limit);
        if (!cancelled) setItems(list);
      } catch {
        if (!cancelled) setItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [excludeType, excludeId, limit]);

  if (!items.length) return null;

  return (
    <section className="mt-10">
      <h2 className="text-2xl font-extrabold text-foreground mb-2">What Parents Say</h2>
      <p className="text-muted-foreground mb-6">
        Families using our safety apps and books, in their own words.
      </p>
      <div className="grid md:grid-cols-3 gap-6">
        {items.map((r) => (
          <figure
            key={r.id}
            className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 soft-shadow"
          >
            <Quote className="w-6 h-6 text-accent mb-3" aria-hidden="true" />
            <StarDisplay value={r.rating} className="mb-3" />
            <blockquote className="flex-1 text-foreground/85 leading-relaxed">
              {r.body.trim()}
            </blockquote>
            <figcaption className="mt-4 pt-4 border-t border-border">
              <span className="font-semibold text-foreground">{r.reviewerName}</span>
              <span className="block text-sm text-muted-foreground">
                {r.targetType === "App" ? "Parent · safety app" : "Parent · book"}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}