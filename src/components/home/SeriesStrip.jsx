import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import SectionHeading from "@/components/home/SectionHeading";
import SeriesCard from "@/components/books/SeriesCard";
import { withPublishedCounts, seriesStoryCount } from "@/lib/seriesCounts";

// Series strip. Hidden while no Series record has a published book yet — no
// empty placeholder. Each card opens the series' own page.
export default function SeriesStrip() {
  const [series, setSeries] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Only published titles count towards a series here: a series with no
      // published book yet is left out entirely rather than advertised empty.
      const [rows, published, collections] = await Promise.all([
        base44.entities.Series.list("order", 12).catch(() => []),
        base44.entities.Book.filter({ isPublished: true }, null, 500).catch(() => []),
        base44.entities.DigitalProduct.filter(
          { isPublished: true, category: "Book Collection" },
          null,
          100
        ).catch(() => []),
      ]);
      if (cancelled) return;
      // Each card quotes the series' story total, worked out by the same rule
      // the series page uses.
      setSeries(
        withPublishedCounts(rows, published)
          .filter((s) => s.publishedCount > 0)
          .map((s) => ({ ...s, storyCount: seriesStoryCount(s, collections, s.publishedCount) }))
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (series.length === 0) return null;

  return (
    <section className="container-pad mx-auto max-w-pad py-16 bg-secondary/30">
      <SectionHeading title="Series to grow with" viewAllLabel="All series" viewAllTo="/series" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {series.slice(0, 5).map((s) => (
          <SeriesCard
            key={s.id}
            series={s}
            publishedCount={s.publishedCount}
            storyCount={s.storyCount}
          />
        ))}
      </div>
    </section>
  );
}