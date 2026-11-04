import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { FileText, BookOpen } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// One tile in a Shop collection rail — a coloring pack/printable or a story,
// both drawn the same way so the shelf stays even. The whole tile links to the
// item's own page, where the buy or read action lives.
export default function ShopCollectionCard({ to, image, title, kicker, price, kind }) {
  const cover = String(image || "").trim();
  const Fallback = kind === "product" ? FileText : BookOpen;

  return (
    <Link
      to={to}
      className="group flex flex-col rounded-2xl bg-card border border-border overflow-hidden hover:border-primary/40 hover:shadow-md transition-all"
    >
      <div className="relative aspect-[3/4] bg-muted overflow-hidden">
        {hasText(cover) ? (
          <Image
            src={cover}
            alt={title}
            className="w-full h-full object-contain object-center group-hover:scale-[1.03] transition-transform duration-500"
            fittingType="fit"
            quality={95}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-accent/20 via-primary/10 to-accent/10">
            <Fallback className="w-8 h-8 text-primary/40" strokeWidth={1.5} />
          </div>
        )}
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
        {hasText(price) && (
          <span className="mt-auto pt-2 text-sm font-display font-extrabold text-foreground">{price}</span>
        )}
      </div>
    </Link>
  );
}