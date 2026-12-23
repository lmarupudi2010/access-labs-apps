import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Smartphone } from "lucide-react";
import ShopCard from "@/components/shop/ShopCard";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { appCta, appStatusLabel } from "@/lib/appPricing";
import { appSlug } from "@/lib/addressSlugs";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import AppCtaLink from "@/components/apps/AppCtaLink";
import AppMembershipNote from "@/components/apps/AppMembershipNote";

// One shelf of the shop: a heading, a short honest line about what the shelf
// holds, and the items. Family apps use their own tile: each is a separate paid
// subscription, so it carries its own price and its own status, never a "free" tag.
function AppTile({ app }) {
  const currency = useVisitorCurrency();
  const status = appStatusLabel(app, currency);

  return (
    <div className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:border-primary/40 transition-colors">
      <Link to={`/apps/${appSlug(app)}`} className="relative block aspect-square bg-muted overflow-hidden">
        {hasText(app.imageUrl) ? (
          <Image
            src={app.imageUrl}
            alt={`${app.name} preview`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-accent/20 via-primary/10 to-accent/10">
            <Smartphone className="w-10 h-10 text-primary/40" strokeWidth={1.5} />
          </div>
        )}
      </Link>
      <div className="p-5 md:p-6 flex flex-col flex-1">
        <span className="self-start text-[10px] font-bold uppercase tracking-wide text-primary bg-primary/10 rounded-full px-2.5 py-1">
          Family app
        </span>
        <h3 className="mt-2 font-bold text-foreground leading-tight text-lg">
          <Link to={`/apps/${appSlug(app)}`} className="hover:text-primary transition-colors">
            {app.name}
          </Link>
        </h3>
        {hasText(app.tagline || app.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">
            {app.tagline || app.description}
          </p>
        )}
        {hasText(status) && (
          <p className="mt-3 font-display text-lg font-extrabold text-foreground">{status}</p>
        )}
        <AppCtaLink
          app={app}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          {appCta(app).label} <ArrowRight className="w-4 h-4" />
        </AppCtaLink>
      </div>
    </div>
  );
}

export default function ShopGroupSection({ group, ratings, books }) {
  return (
    <section className="container-pad mx-auto max-w-pad pb-12" aria-label={group.title}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">{group.title}</h2>
          {hasText(group.blurb) && <p className="mt-1.5 text-muted-foreground">{group.blurb}</p>}
          {group.key === "apps" && <AppMembershipNote className="mt-3" />}
        </div>
        {group.cta && (
          <Link
            to={group.cta.to}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            {group.cta.label} <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {group.items.map((item) =>
          group.kind === "app" ? (
            <AppTile key={item.id} app={item} />
          ) : (
            <ShopCard key={item.id} product={item} rating={(ratings || {})[item.id]} books={books} />
          )
        )}
      </div>
    </section>
  );
}