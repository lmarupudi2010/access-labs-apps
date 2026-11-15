import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { ArrowRight } from "lucide-react";

// A visual category tile: a real book cover from the category sits behind a deep
// ink wash, so a parent can recognise the shelf at a glance and jump straight in.
// A category with no cover yet keeps the same shape with a soft tinted panel.
export default function CategoryCard({ to, title, count, countLabel, image, icon: Icon }) {
  return (
    <Link
      to={to}
      className="group relative block overflow-hidden rounded-2xl border border-border soft-shadow transition-all hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-[4/3] w-full">
        {image ? (
          <Image
            src={image}
            alt=""
            fittingType="fill"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-secondary">
            <Icon className="h-10 w-10 text-primary/40" strokeWidth={1.5} />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/45 to-transparent" />

        {Icon && (
          <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-primary-foreground/90 text-primary shadow-sm">
            <Icon className="h-4 w-4" strokeWidth={2} />
          </span>
        )}

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          <div className="min-w-0">
            <h3 className="truncate font-heading text-lg font-bold text-primary-foreground">{title}</h3>
            <p className="mt-0.5 text-xs font-semibold text-primary-foreground/80">
              {count} {countLabel}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-primary-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-foreground" />
        </div>
      </div>
    </Link>
  );
}