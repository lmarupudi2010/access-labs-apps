import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import ReplaceCoverButton from "@/components/admin/covers/ReplaceCoverButton";

// One book whose cover artwork still prints the old author name: what the cover
// says, what the record says, and the button that replaces the image.
export default function CoverRow({ row, onReplaced }) {
  return (
    <tr className="border-b border-border align-top">
      <td className="py-3 pr-3">
        <div className="w-16 aspect-[2/3] rounded-md overflow-hidden bg-muted border border-border">
          {row.coverImageUrl ? (
            <Image
              src={row.coverImageUrl}
              alt={`Current cover of ${row.title}`}
              fittingType="fill"
              className="w-full h-full object-cover"
            />
          ) : null}
        </div>
      </td>
      <td className="py-3 pr-3">
        <Link to={`/books/${row.slug}`} className="font-semibold text-foreground hover:text-primary">
          {row.title}
        </Link>
        <div className="text-xs text-muted-foreground font-mono mt-0.5">/books/{row.slug}</div>
      </td>
      <td className="py-3 pr-3 text-sm">
        <span className="inline-block rounded-full bg-destructive/10 text-destructive px-2.5 py-0.5 font-semibold">
          {row.printedName || "no name"}
        </span>
      </td>
      <td className="py-3 pr-3 text-sm text-foreground">{row.recordAuthor || "—"}</td>
      <td className="py-3 text-right">
        <ReplaceCoverButton row={row} onReplaced={onReplaced} />
      </td>
    </tr>
  );
}