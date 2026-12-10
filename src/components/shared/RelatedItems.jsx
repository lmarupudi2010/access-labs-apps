import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Smartphone, FileText, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { categoryLabel } from "@/lib/categoryLabels";

const CONFIG = {
  Book: { route: "/books", imageKey: "coverImageUrl", titleKey: "title", Icon: BookOpen },
  App: { route: "/apps", imageKey: "imageUrl", titleKey: "name", Icon: Smartphone },
  Printable: { route: "/printables", imageKey: "imageUrl", titleKey: "title", Icon: FileText },
};

export default function RelatedItems({ entityName, category, currentId }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await base44.entities[entityName].list();
        if (cancelled) return;
        const related = (all || [])
          .filter(
            (r) =>
              r.isPublished &&
              r.id !== currentId &&
              (!category || r.category === category)
          )
          .slice(0, 3);
        setItems(related);
      } catch {
        if (!cancelled) setItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [entityName, category, currentId]);

  if (!items || items.length === 0) return null;

  const { route, imageKey, titleKey, Icon } = CONFIG[entityName] || {};

  return (
    <section className="mt-12 pt-8 border-t border-border">
      <div className="flex items-center gap-2 mb-5">
        <span className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center">
          <Icon className="w-4 h-4" />
        </span>
        <h2 className="text-xl font-extrabold text-foreground">You Might Also Like</h2>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => (
          <Link
            key={item.id}
            to={
              entityName === "Printable"
                ? `/printables/${item.slug || item.id}`
                : `${route}/${item.id}`
            }
            className="group rounded-2xl bg-card border border-border overflow-hidden soft-shadow hover:soft-shadow-lg transition-shadow"
          >
            <div className="h-40 bg-muted overflow-hidden">
              {item[imageKey] ? (
                <Image
                  src={item[imageKey]}
                  alt={`${item[titleKey]} preview`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  fittingType="fill"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                  <Icon className="w-10 h-10" strokeWidth={1.5} />
                </div>
              )}
            </div>
            <div className="p-4">
              {item.category && (
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary mb-2">
                  {categoryLabel(item.category)}
                </span>
              )}
              <h3 className="font-bold text-foreground leading-snug line-clamp-2">{item[titleKey]}</h3>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary group-hover:gap-2 transition-all">
                View details <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}