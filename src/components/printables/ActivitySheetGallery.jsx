import React from "react";
import ActivitySheetCard from "@/components/printables/ActivitySheetCard";

// The free activity-sheet gallery at the top of the Printables page. Shows the
// activity packs that already have a thumbnail and a file ready to download;
// the week's gated free printable is left out because it asks for an email.
export default function ActivitySheetGallery({ records, limit = 12 }) {
  const items = (records || [])
    .filter((p) => /activ/i.test(p.category || "") && p.downloadUrl && !p.is_weekly_free)
    .slice(0, limit);

  if (!items.length) return null;

  return (
    <section className="mb-12">
      <h2 className="text-2xl md:text-3xl font-extrabold text-foreground text-balance">
        Free Activity Sheets
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Print-and-play activity packs for every age — no email needed, just download and print.
      </p>
      <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => (
          <ActivitySheetCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}