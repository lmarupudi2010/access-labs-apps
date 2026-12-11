import React from "react";
import ActivitySheetCard from "@/components/printables/ActivitySheetCard";
import { useDownloadableIds } from "@/lib/protectedDownloads";

// The gallery at the top of the Printables page: every sheet that already
// has a file ready — activity packs, worksheets, checklists, planners and
// colouring pages alike — in the same grid as the reading library, each with its
// own download button. It is given the catalogue's filtered rows, so the sheets a
// visitor has narrowed down to are exactly the ones they can download here. The
// week's gated free printable is left out because it asks for an email; it has
// its own banner above.
export default function ActivitySheetGallery({ records }) {
  const withFile = useDownloadableIds("printable");
  const items = (records || []).filter((p) => withFile?.has(String(p.id)) && !p.is_weekly_free);
  if (!items.length) return null;

  return (
    <section className="mb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-2xl md:text-3xl font-extrabold text-foreground text-balance">
          Printables to download
        </h2>
        <p className="text-sm font-semibold text-muted-foreground">
          {items.length} {items.length === 1 ? "sheet" : "sheets"} ready to download
        </p>
      </div>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Print-and-play sheets for every age — activity packs, worksheets, planners and
        colouring pages. Family Plus members download and print every sheet; everyone can open the sample pages.
      </p>
      <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {items.map((item) => (
          <ActivitySheetCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}