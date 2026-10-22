import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Apple, Leaf } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { printableAgeLabel } from "@/lib/printableFilters";

// Card for a Dietitian Advice printable on the Nutrition Corner page. Surfaces
// the diet name and age band up front; the body opens the printable detail page
// where the full advice (recommended diet, nutritional values, benefits) lives.
export default function DietitianAdviceCard({ item }) {
  return (
    <div className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={`/Catalog/Printables/${item.id}`} className="flex flex-col flex-1 min-h-0">
        <div className="relative h-40 overflow-hidden">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={`${item.title} preview`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/15 via-accent/10 to-primary/10 text-primary">
              <Apple className="w-10 h-10" strokeWidth={1.5} />
            </div>
          )}
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
            Dietitian Advice
          </span>
        </div>
        <div className="p-5 flex flex-col flex-1">
          {hasText(item.diet_name) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
              <Leaf className="w-3.5 h-3.5" /> {item.diet_name}
            </span>
          )}
          <h3 className="mt-1.5 text-lg font-bold text-foreground leading-tight">{item.title}</h3>
          {hasText(item.description) && (
            <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
          )}
          {hasText(printableAgeLabel(item)) && (
            <p className="mt-2 text-xs text-muted-foreground">Ages: {printableAgeLabel(item)}</p>
          )}
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-accent transition-colors">
            Read the advice <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </Link>
    </div>
  );
}