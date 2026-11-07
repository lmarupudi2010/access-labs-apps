import React from "react";
import { Quote } from "lucide-react";
import { StarDisplay } from "@/components/reviews/StarRating";

// One parent testimonial. "home" is the deep-teal house card used in the home
// page column; "detail" is the light card used beside a book or product.
export default function TestimonialCard({ review, sourceTitle, variant = "detail" }) {
  const quote = (review.body || "").trim();
  const kind = review.targetType === "App" ? "Family safety tool" : "Book";
  const source = sourceTitle
    ? `${kind} · ${sourceTitle}`
    : review.targetType === "App"
      ? "Parent · safety app"
      : "Parent · book";

  if (variant === "home") {
    return (
      <article className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground">
        <div className="flex items-center justify-between gap-4">
          <StarDisplay value={review.rating} />
          <Quote className="w-6 h-6 text-accent shrink-0" aria-hidden="true" />
        </div>
        <blockquote className="mt-4 text-lg leading-relaxed text-primary-foreground/90">
          {quote}
        </blockquote>
        <div className="mt-5 border-t border-primary-foreground/15 pt-4">
          <div className="font-bold">{review.reviewerName}</div>
          <div className="text-sm text-primary-foreground/75">{source}</div>
        </div>
      </article>
    );
  }

  return (
    <figure className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 soft-shadow">
      <Quote className="w-6 h-6 text-accent mb-3" aria-hidden="true" />
      <StarDisplay value={review.rating} className="mb-3" />
      <blockquote className="flex-1 text-foreground/85 leading-relaxed">{quote}</blockquote>
      <figcaption className="mt-4 pt-4 border-t border-border">
        <span className="font-semibold text-foreground">{review.reviewerName}</span>
        <span className="block text-sm text-muted-foreground">{source}</span>
      </figcaption>
    </figure>
  );
}