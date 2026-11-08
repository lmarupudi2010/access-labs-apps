import React from "react";
import ActivitySheetCard from "@/components/printables/ActivitySheetCard";

// The quick-download gallery at the top of the Printables page: every free sheet
// that already has a file ready — activity packs, worksheets, checklists,
// planners and colouring pages alike — laid out in the same grid as the reading
// library. One sheet from each kind is shown first, so the gallery shows the
// whole range rather than eight activity packs in a row. The week's gated free
// printable is left out because it asks for an email; it has its own banner.
export default function ActivitySheetGallery({ records, limit = 8 }) {
  const available = (records || []).filter((p) => p.downloadUrl && !p.is_weekly_free);

  // First of every kind, in catalogue order, then the rest to fill the grid.
  const leading = [];
  const seenKinds = new Set();
  for (const item of available) {
    const kind = item.category || "";
    if (seenKinds.has(kind)) continue;
    seenKinds.add(kind);
    leading.push(item);
  }
  const ordered = [...leading, ...available.filter((p) => !leading.includes(p))];
  const items = ordered.slice(0, limit);

  if (!items.length) return null;

  return (
    <section className="mb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground text-balance">
            Free printables to download
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Print-and-play sheets for every age — activity packs, worksheets, planners and
            colouring pages. No email needed: download and print.
          </p>
        </div>
        {available.length > items.length && (
          <p className="text-sm text-muted-foreground">
            Showing {items.length} of {available.length} — browse the full catalogue below.
          </p>
        )}
      </div>
      <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {items.map((item) => (
          <ActivitySheetCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}