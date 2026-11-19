import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Smartphone } from "lucide-react";
import { Image } from "@/components/ui/image";
import SectionHeading from "@/components/home/SectionHeading";
import { hasText } from "@/lib/homeUtils";

import { appCta, appStatusLabel } from "@/lib/appPricing";
import { appSlug } from "@/lib/addressSlugs";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import AppCtaLink from "@/components/apps/AppCtaLink";
import AppMembershipNote from "@/components/apps/AppMembershipNote";

function AppCard({ app }) {
  const currency = useVisitorCurrency();
  const status = appStatusLabel(app, currency);

  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300">
      <Link to={`/apps/${appSlug(app)}`} className="relative block h-44 bg-muted overflow-hidden">
        {app.imageUrl ? (
          <Image src={app.imageUrl} alt={`${app.name} preview`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <Smartphone className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
      </Link>
      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link to={`/apps/${appSlug(app)}`}>
            <h3 className="text-xl font-bold text-foreground hover:text-primary transition-colors">{app.name}</h3>
          </Link>
          {hasText(status) && (
            <span className="text-right text-xs font-bold text-primary">{status}</span>
          )}
        </div>
        {hasText(app.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">{app.description}</p>
        )}
        <AppCtaLink
          app={app}
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          {appCta(app).label}
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </AppCtaLink>
      </div>
    </article>
  );
}

export default function AppsSection({ setting, apps }) {
  const list = (apps || []).slice(0, 3);
  return (
    <section id="apps" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <SectionHeading
        title={setting?.appsSectionTitle || "Family safety & wellness apps"}
        viewAllLabel="View All Apps"
        viewAllTo="/apps"
      />
      <AppMembershipNote className="mt-4 max-w-2xl" />
      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
          No apps published yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.map((a) => <AppCard key={a.id} app={a} />)}
        </div>
      )}
    </section>
  );
}