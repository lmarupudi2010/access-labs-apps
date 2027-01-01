import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { StarDisplay } from "@/components/reviews/StarRating";
import ReviewList from "@/components/reviews/ReviewList";
import ReviewForm from "@/components/reviews/ReviewForm";
import ParentTestimonials from "@/components/reviews/ParentTestimonials";
import { linkedReviews } from "@/lib/reviewStats";
import { isPrintableType } from "@/lib/bookType";
import { displayTitle } from "@/lib/displayTitle";

// The reviews block on a book page. It leads with this title's own published
// reviews; a book nobody has reviewed yet still gets a section, filled with what
// families said about our other stories, and any reader can add the first review.
export default function BookReviews({ book }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  // How many other titles' testimonials are standing in, so the section can stay
  // out of the way when there are none of those either.
  const [fallbackCount, setFallbackCount] = useState(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await base44.entities.Review.filter(
        { targetType: "Book", targetId: book.id, status: "approved" },
        "-created_date",
        12
      );
      // Only reviews an admin has approved are shown and counted in the
      // average (see lib/reviewStats).
      setReviews(linkedReviews(rows || []));
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [book.id]);

  const printable = isPrintableType(book);
  useEffect(() => {
    if (!printable) fetchReviews();
  }, [fetchReviews, printable]);
  if (printable) return null;

  const average = reviews.length
    ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
    : 0;

  const form = <ReviewForm targetType="Book" targetId={book.id} onSubmitted={fetchReviews} />;

  return (
    <section id="reviews" className="mt-14 scroll-mt-24">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Reviews</h2>
        {reviews.length > 0 && (
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <StarDisplay value={average} />
            <span className="font-semibold text-foreground">{average.toFixed(1)}</span>
            <span>
              · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
            </span>
          </span>
        )}
      </div>

      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      ) : reviews.length > 0 ? (
        <div className="grid lg:grid-cols-[1fr_360px] gap-8 items-start">
          <ReviewList reviews={reviews} />
          {form}
        </div>
      ) : fallbackCount === 0 ? (
        <div className="max-w-xl">
          <p className="text-muted-foreground">
            No reviews of {displayTitle(book.title)} yet. Tell other families what your child thought of this story.
          </p>
          <div className="mt-6">{form}</div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[1fr_360px] gap-8 items-start">
          <div>
            {fallbackCount !== 0 && (
              <p className="text-muted-foreground mb-2">
                No reviews of {displayTitle(book.title)} yet — while you are here, this is what families told us about
                our other stories.
              </p>
            )}
            <ParentTestimonials
              variant="detail"
              excludeType="Book"
              excludeId={book.id}
              limit={3}
              onLoaded={setFallbackCount}
            />
          </div>
          {form}
        </div>
      )}
    </section>
  );
}