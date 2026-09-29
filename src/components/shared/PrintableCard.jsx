import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { printablePath, skillLabel } from "@/lib/printables";

export default function PrintableCard({ item }) {
  return (
    <Link
      to={printablePath(item)}
      className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300"
    >
      <div className="relative h-40 overflow-hidden">
        {item.preview_image || item.imageUrl ? (
          <Image
            src={item.preview_image || item.imageUrl}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-accent/15 via-primary/10 to-accent/10 text-primary">
            <FileText className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        {hasText(item.category) && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
            {item.category}
          </span>
        )}
        {item.is_weekly_free && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-accent text-accent-foreground">
            Free this week
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        {hasText(item.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {hasText(item.ageRange) && <span>Ages: {item.ageRange}</span>}
          {hasText(item.skill) && <span>{skillLabel(item.skill)}</span>}
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:underline">
          View &amp; download <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </span>
      </div>
    </Link>
  );
}