import React, { useEffect, useState } from "react";
import { Quote } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { StarDisplay } from "@/components/reviews/StarRating";

// Parent reviews on the home page, in the same house style as the author cards:
// deep-teal gradient card, rounded corners, accent stars, stacked in one
// vertical column so each quote reads on its own. Only approved positive parent
// reviews of the books and safety tools appear; the section hides itself when
// there are none.
export default function ReviewsSection({ limit = 4 }) {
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
  }, [limit]);

  if (!items.length) return null;

  return (
    <section id="reviews" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance">
        What Parents Say
      </h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        Families sharing their experiences with our books and family safety tools.
      </p>

      <div className="mt-10 flex flex-col gap-6 max-w-3xl">
        {items.map((r) => (
          <article
            key={r.id}
            className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground"
          >
            <div className="flex items-center justify-between gap-4">
              <StarDisplay value={r.rating} />
              <Quote className="w-6 h-6 text-accent shrink-0" aria-hidden="true" />
            </div>
            <blockquote className="mt-4 text-lg leading-relaxed text-primary-foreground/90">
              {r.body.trim()}
            </blockquote>
            <div className="mt-5 border-t border-primary-foreground/15 pt-4">
              <div className="font-bold">{r.reviewerName}</div>
              <div className="text-sm text-primary-foreground/75">
                {r.targetType === "App" ? "Parent · family safety tool" : "Parent · book"}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}