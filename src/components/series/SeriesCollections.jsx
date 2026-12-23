import React from "react";
import { Link } from "react-router-dom";
import { Layers, ArrowRight } from "lucide-react";
import DigitalPriceChip from "@/components/catalog/DigitalPriceChip";
import { formatUsd } from "@/lib/bookPricing";
import { bundleSavings } from "@/lib/shopPricing";

// The series' bundle products — the volume collections and the complete set —
// shown under the series intro, each linking to its shop page.
const STATUS_LABEL = {
  coming_soon: "Coming soon",
  build_pending: "In preparation",
};

export default function SeriesCollections({ seriesName, bundles, books }) {
  if (!bundles.length) return null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground">Collections</h2>
      <p className="mt-1 text-muted-foreground">
        Take {seriesName} in volumes, or collect the whole series in one bundle.
      </p>
      <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {bundles.map((bundle) => (
          <Link
            key={bundle.id}
            to={`/catalog/digital/${bundle.id}`}
            className="group rounded-2xl border border-border bg-card p-5 soft-shadow transition hover:border-primary/40"
          >
            <div className="flex items-start gap-4">
              <span className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Layers className="w-6 h-6" strokeWidth={1.8} />
              </span>
              <div className="min-w-0">
                <h3 className="font-heading text-lg font-bold leading-snug text-foreground group-hover:text-primary">
                  {bundle.title}
                </h3>
                {bundle.description && (
                  <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">{bundle.description}</p>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {bundle.status === "on_sale" ? (
                <DigitalPriceChip product={bundle} />
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-muted text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {STATUS_LABEL[bundle.status] || "Coming soon"}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                View <ArrowRight className="w-4 h-4" />
              </span>
            </div>
            {/* The same "was" total and saving the Shop and every book page show,
                read from the one shared arithmetic in src/lib/shopPricing — with
                the series' own books, so the total is what the stories cost. */}
            {bundle.status === "on_sale" && bundleSavings(bundle, null, books) && (
              <p className="mt-2 text-xs font-bold text-muted-foreground">
                Was {formatUsd(bundleSavings(bundle, null, books).total)} · save{" "}
                {formatUsd(bundleSavings(bundle, null, books).saveUsd)}
              </p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}