import React from "react";
import { Link } from "react-router-dom";
import RecordImage from "@/components/shared/RecordImage";
import { FileText, BookOpen } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// One tile in a Shop collection rail — a coloring pack/printable or a story,
// both drawn the same way so the shelf stays even. The whole tile links to the
// item's own page, where the buy or read action lives.
export default function ShopCollectionCard({ to, record, image, title, kicker, price, kind }) {
  const Fallback = kind === "product" ? FileText : BookOpen;

  return (
    <Link
      to={to}
      className="group flex flex-col rounded-2xl bg-card border border-border overflow-hidden hover:border-primary/40 hover:shadow-md transition-all"
    >
      <div className="relative aspect-[3/4] bg-muted overflow-hidden">
        <RecordImage
          record={record}
          src={image}
          title={title}
          kind={kind === "product" ? "preview" : "cover"}
          icon={Fallback}
          fit={kind === "product" ? "cover" : "contain"}
          className="group-hover:scale-[1.03] transition-transform duration-500"
        />
      </div>

      <div className="p-3 flex flex-col flex-1">
        {hasText(kicker) && (
          <span className="text-[10px] font-bold uppercase tracking-wide text-primary">
            {kicker}
          </span>
        )}
        <h4 className="mt-1 text-sm font-bold leading-snug text-foreground line-clamp-2 group-hover:text-primary transition-colors">
          {title}
        </h4>
        {price != null && price !== "" && (
          <div className="mt-auto pt-2 text-sm font-display font-extrabold text-foreground">{price}</div>
        )}
      </div>
    </Link>
  );
}