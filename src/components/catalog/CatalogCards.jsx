import React from "react";
import { Smartphone, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import BookCard from "@/components/shared/BookCard";
import DigitalProductCard from "@/components/shared/DigitalProductCard";

export { BookCard };
export { DigitalProductCard as DigitalCard };

export function AppCard({ app }) {
  const suffix =
    app.billingPeriod === "month" ? "/month" : app.billingPeriod === "year" ? "/year" : "";
  const price =
    app.price == null ? null : app.price === 0 ? "Free" : `₹${app.price}${suffix}`;
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={`/Catalog/Apps/${app.id}`} className="block"><div className="relative h-44 bg-muted overflow-hidden">
        {app.imageUrl ? (
          <Image src={app.imageUrl} alt={app.name} className="w-full h-full object-cover" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <Smartphone className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
      </div></Link>
      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link to={`/Catalog/Apps/${app.id}`}><h3 className="text-xl font-bold text-foreground hover:text-primary transition-colors">{app.name}</h3></Link>
          {price && <span className="text-sm font-bold text-primary whitespace-nowrap">{price}</span>}
        </div>
        {hasText(app.tagline) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{app.tagline}</p>
        )}
        <div className="mt-5">
          {hasText(app.ctaUrl) ? (
            <a
              href={app.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent"
            >
              Learn More <ArrowRight className="w-4 h-4" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-muted text-muted-foreground/60 text-sm font-semibold cursor-not-allowed">
              Coming soon
            </span>
          )}
        </div>
      </div>
    </article>
  );
}