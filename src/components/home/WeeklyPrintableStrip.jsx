import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import RecordImage from "@/components/shared/RecordImage";
import { hasText } from "@/lib/homeUtils";
import { printableAgeLabel } from "@/lib/printableFilters";

// This week's free printable, as one slim strip under the shelves. It reads the
// single published sheet flagged is_weekly_free — the same flag the printables
// catalogue and the email gate use — and draws nothing at all while no sheet
// carries it, so the page closes up instead of showing an empty band.
export default function WeeklyPrintableStrip({ className = "mt-12" }) {
  const [item, setItem] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Printable
      .filter({ is_weekly_free: true, isPublished: true }, "-updated_date", 1)
      .then((rows) => {
        if (cancelled) return;
        const list = rows?.items || rows || [];
        setItem(list[0] || null);
      })
      .catch(() => {
        if (!cancelled) setItem(null);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing flagged, or still reading: no strip.
  if (!loaded || !item) return null;

  const age = printableAgeLabel(item);

  return (
    <section className={`container-pad mx-auto max-w-pad ${className}`}>
      <div className="overflow-hidden rounded-3xl border border-accent/30 bg-card soft-shadow">
        <div className="grid items-stretch sm:grid-cols-[168px_1fr]">
          <div className="h-40 bg-muted sm:h-full">
            <RecordImage record={item} title={item.title} icon={FileText} />
          </div>
          <div className="flex flex-col justify-center gap-2.5 p-6 sm:p-7">
            <span className="inline-flex w-fit items-center rounded-full bg-accent/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-accent-foreground">
              This week&rsquo;s free printable
            </span>
            <h2 className="font-display text-xl font-extrabold leading-tight text-foreground text-balance sm:text-2xl">
              {item.title}
            </h2>
            {hasText(item.description) && (
              <p className="line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link
                to={`/printables/${item.slug || item.id}`}
                className="group inline-flex items-center gap-1.5 text-sm font-bold text-primary transition-colors hover:text-accent"
              >
                Get this week&rsquo;s printable
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              {hasText(age) && <span className="text-xs text-muted-foreground">{age}</span>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}