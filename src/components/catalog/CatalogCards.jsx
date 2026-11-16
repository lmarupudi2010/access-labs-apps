import React from "react";
import { Smartphone, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import BookCard from "@/components/shared/BookCard";
import DigitalProductCard from "@/components/shared/DigitalProductCard";
import { appCta, appStatusLabel } from "@/lib/appPricing";
import { appSlug } from "@/lib/addressSlugs";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import AppCtaLink from "@/components/apps/AppCtaLink";

export { BookCard };
export { DigitalProductCard as DigitalCard };

export function AppCard({ app }) {
  const currency = useVisitorCurrency();
  const status = appStatusLabel(app, currency);
  // The same named address the home page and the shop use.
  const href = `/apps/${appSlug(app)}`;
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={href} className="block"><div className="relative h-44 bg-muted overflow-hidden">
        {app.imageUrl ? (
          <Image src={app.imageUrl} alt={`${app.name} preview`} className="w-full h-full object-cover" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <Smartphone className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
      </div></Link>
      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link to={href}><h3 className="text-xl font-bold text-foreground hover:text-primary transition-colors">{app.name}</h3></Link>
          {hasText(status) && (
            <span className="text-right text-xs font-bold text-primary">{status}</span>
          )}
        </div>
        {hasText(app.tagline) && (
          <p className="mt-2 text-sm font-semibold text-foreground/80 line-clamp-2">{app.tagline}</p>
        )}
        {hasText(app.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">{app.description}</p>
        )}
        <div className="mt-5">
          <AppCtaLink
            app={app}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent"
          >
            {appCta(app).label} <ArrowRight className="w-4 h-4" />
          </AppCtaLink>
        </div>
      </div>
    </article>
  );
}