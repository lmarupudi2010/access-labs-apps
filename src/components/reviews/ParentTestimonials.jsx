import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import TestimonialCard from "@/components/reviews/TestimonialCard";

// Parent testimonials built from our own approved 4-5 star reviews of the books
// and family safety tools. Used on the home page (teal stacked column) and on
// book detail pages (light card grid), where the title's own reviews stay in
// its ReviewSection and are excluded here. Quietly hidden when none qualify.
export default function ParentTestimonials({
  variant = "detail",
  excludeType,
  excludeId,
  limit = 3,
  onLoaded,
}) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await base44.entities.Review.filter(
          { status: "approved", targetType: { $in: ["Book", "App"] }, rating: { $gte: 4 } },
          { sort: "-created_date", limit: 24 }
        );
        const rows = page?.items || page || [];
        const list = rows
          // Only reviews written by a real account are shown, exactly as the
          // star average counts them. Seeded rows carry no user_id.
          .filter((r) => !!r.user_id)
          .filter((r) => !(r.targetType === excludeType && r.targetId === excludeId))
          .filter((r) => typeof r.body === "string" && r.body.trim().length > 40)
          .slice(0, limit);

        // Name the book or app each quote is about, so the proof is concrete.
        const bookIds = [...new Set(list.filter((r) => r.targetType === "Book" && r.targetId).map((r) => r.targetId))];
        const appIds = [...new Set(list.filter((r) => r.targetType === "App" && r.targetId).map((r) => r.targetId))];
        const titles = {};
        const [books, apps] = await Promise.all([
          bookIds.length
            ? base44.entities.Book.filter({ id: { $in: bookIds } }, { limit: 50 }).catch(() => null)
            : null,
          appIds.length
            ? base44.entities.App.filter({ id: { $in: appIds } }, { limit: 50 }).catch(() => null)
            : null,
        ]);
        for (const b of books?.items || []) titles[b.id] = b.title;
        for (const a of apps?.items || []) titles[a.id] = a.name;

        if (cancelled) return;
        setItems(list.map((r) => ({ review: r, sourceTitle: titles[r.targetId] || "" })));
        // Told to the parent so a layout that only makes sense with testimonials
        // beside it can stay out of the way while there are none to show.
        onLoaded?.(list.length);
      } catch {
        if (!cancelled) {
          setItems([]);
          onLoaded?.(0);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excludeType, excludeId, limit]);

  if (!items.length) return null;
  // On the home page the proof appears only once there are at least three
  // approved four- and five-star reviews behind it.
  if (variant === "column" && items.length < 3) return null;

  // Compact stacked column for placing the quotes beside other content.
  if (variant === "column") {
    return (
      <div>
        <h3 className="text-2xl font-extrabold text-foreground text-balance">What parents say</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Families sharing their experience with our books and family safety tools.
        </p>
        <div className="mt-6 flex flex-col gap-5">
          {items.map(({ review, sourceTitle }) => (
            <TestimonialCard
              key={review.id}
              review={review}
              sourceTitle={sourceTitle}
              variant="home"
            />
          ))}
        </div>
      </div>
    );
  }

  const isHome = variant === "home";

  return (
    <section
      id={isHome ? "reviews" : undefined}
      className={isHome ? "container-pad mx-auto max-w-pad py-20 scroll-mt-24" : "mt-10"}
    >
      <h2
        className={
          isHome
            ? "text-3xl md:text-4xl font-extrabold text-foreground text-balance"
            : "text-2xl font-extrabold text-foreground mb-2"
        }
      >
        What Parents Say
      </h2>
      <p className={isHome ? "mt-3 max-w-2xl text-muted-foreground" : "text-muted-foreground mb-6"}>
        Families sharing their experiences with our books and family safety tools.
      </p>

      <div
        className={
          isHome
            ? "mt-10 flex flex-col gap-6 max-w-3xl"
            : "grid md:grid-cols-3 gap-6"
        }
      >
        {items.map(({ review, sourceTitle }) => (
          <TestimonialCard
            key={review.id}
            review={review}
            sourceTitle={sourceTitle}
            variant={isHome ? "home" : "detail"}
          />
        ))}
      </div>
    </section>
  );
}