import React, { useEffect, useState } from "react";
import { Star, ShieldCheck, GraduationCap, Apple } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { hasText } from "@/lib/homeUtils";

// Trust band for the Shop page: surfaces the brand's credibility signals —
// expert-developed stories, dietitian-approved nutrition, the author's name,
// and a real aggregate rating from approved family reviews. Review numbers
// come from the Review entity (approved only); nothing is fabricated.
export default function ShopTrustBand({ setting }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [count, agg] = await Promise.all([
        base44.entities.Review.count({ isApproved: true }).catch(() => 0),
        base44.entities.Review
          .aggregate({ query: { isApproved: true }, avg: "rating" })
          .catch(() => null),
      ]);
      if (cancelled) return;
      const rows = (agg && agg.rows) || [];
      const avg = rows[0] && typeof rows[0].avg_rating === "number" ? rows[0].avg_rating : null;
      setStats({ count: typeof count === "number" ? count : 0, avg });
    })();
    return () => { cancelled = true; };
  }, []);

  const author = String(setting?.authorName || "").trim();
  const reviewText =
    stats && stats.count > 0
      ? stats.avg
        ? `★ ${stats.avg.toFixed(1)} from ${stats.count} family review${stats.count === 1 ? "" : "s"}`
        : `${stats.count} family review${stats.count === 1 ? "" : "s"}`
      : null;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-foreground/80">
      <span className="inline-flex items-center gap-2 font-semibold">
        <GraduationCap className="w-4 h-4 text-primary" /> Expert-developed
      </span>
      <span className="inline-flex items-center gap-2 font-semibold">
        <Apple className="w-4 h-4 text-accent-foreground" /> Dietitian-approved nutrition
      </span>
      {hasText(author) && (
        <span className="inline-flex items-center gap-2 font-semibold">
          <ShieldCheck className="w-4 h-4 text-coral" /> By {author}
        </span>
      )}
      {reviewText && (
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Star className="w-4 h-4 text-accent fill-accent" /> {reviewText}
        </span>
      )}
    </div>
  );
}