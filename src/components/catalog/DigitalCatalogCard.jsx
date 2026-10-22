import React from "react";
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { isFreeProduct, productMeta } from "@/lib/digitalProducts";
import DigitalPriceChip from "@/components/catalog/DigitalPriceChip";
import DigitalProductActions from "@/components/catalog/DigitalProductActions";

// A digital product card in the /Catalog/Digital grid. The whole card opens the
// product page; the buy / download / notify controls sit above that link.
export default function DigitalCatalogCard({ item }) {
  const meta = productMeta(item);
  const highlights = (item.highlights || []).slice(0, 3);

  return (
    <article className="group relative rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <div className="relative h-40 overflow-hidden">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={`${item.title} preview`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/15 via-accent/10 to-primary/10 text-primary">
            <FileText className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        {hasText(item.badge) && (
          <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold shadow-sm">
            {item.badge}
          </span>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1">
        {!isFreeProduct(item) && <DigitalPriceChip product={item} />}
        <h3 className="mt-3 text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        {meta.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{meta.join(" · ")}</p>}
        {highlights.length > 0 && (
          <ul className="mt-3 space-y-1.5 flex-1">
            {highlights.map((line) => (
              <li key={line} className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 pt-4 border-t border-border/60 relative z-10">
          <DigitalProductActions product={item} />
        </div>
      </div>

      <Link to={`/Catalog/Digital/${item.id}`} className="absolute inset-0" aria-label={`View ${item.title}`} />
    </article>
  );
}