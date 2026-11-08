import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { StarDisplay } from "@/components/reviews/StarRating";
import { reviewSummary } from "@/lib/reviewStats";

export default function RatingBadge({ targetType, targetId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await base44.entities.Review.filter({ targetType, targetId, status: "approved" });
        if (cancelled) return;
        // Reviews with no linked account are hidden and left out of the average/count.
        const summary = reviewSummary(rows);
        setData(summary.count ? { avg: summary.average, count: summary.count } : null);
      } catch {
        if (!cancelled) setData(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [targetType, targetId]);

  if (!data) return null;
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <StarDisplay value={data.avg} />
      <span className="font-semibold text-foreground">{data.avg.toFixed(1)}</span>
      <span>
        · {data.count} {data.count === 1 ? "review" : "reviews"}
      </span>
    </span>
  );
}