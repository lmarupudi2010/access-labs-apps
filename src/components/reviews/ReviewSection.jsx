import React, { useEffect, useState, useCallback } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { StarDisplay } from "@/components/reviews/StarRating";
import ReviewList from "@/components/reviews/ReviewList";
import ReviewForm from "@/components/reviews/ReviewForm";
import { reviewSummary } from "@/lib/reviewStats";

// hideWhenEmpty: for pages that must not show an empty reviews block. While no
// approved review exists, the list/counts are omitted entirely and only the
// (count-free) review form stays, so the first review can still be submitted.
export default function ReviewSection({ targetType, targetId, hideWhenEmpty = false }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await base44.entities.Review.filter(
        { targetType, targetId, status: "approved" },
        "-created_date",
        200
      );
      setReviews(rows || []);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [targetType, targetId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // Seeded reviews carry no linked account, so they are hidden and left out of the count.
  const { list: visibleReviews, average: avg } = reviewSummary(reviews);

  if (hideWhenEmpty && !loading && visibleReviews.length === 0) {
    return (
      <section id="reviews" className="mt-14 scroll-mt-24">
        <div className="max-w-xl">
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Share a review</h2>
          <p className="mt-2 text-muted-foreground">
            Tell other families what your child thought of this story. Reviews appear here once we&rsquo;ve
            read them.
          </p>
          <div className="mt-6">
            <ReviewForm targetType={targetType} targetId={targetId} onSubmitted={fetchReviews} />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="reviews" className="mt-14 scroll-mt-24">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Reviews</h2>
        {visibleReviews.length > 0 && (
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <StarDisplay value={avg} />
            <span className="font-semibold text-foreground">{avg.toFixed(1)}</span>
            <span>· {visibleReviews.length} {visibleReviews.length === 1 ? "review" : "reviews"}</span>
          </span>
        )}
      </div>
      <div className="grid lg:grid-cols-[1fr_360px] gap-8 items-start">
        <div>
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          ) : (
            <ReviewList reviews={visibleReviews} />
          )}
        </div>
        <ReviewForm targetType={targetType} targetId={targetId} onSubmitted={fetchReviews} />
      </div>
    </section>
  );
}