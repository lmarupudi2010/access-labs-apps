import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Smartphone, FileText, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { categoryLabel } from "@/lib/categoryLabels";
import { resolveImage } from "@/lib/recordImage";
import { loadPrintableCovers } from "@/lib/printableCovers";

const CONFIG = {
  Book: { route: "/books", titleKey: "title", Icon: BookOpen },
  App: { route: "/apps", titleKey: "name", Icon: Smartphone },
  Printable: { route: "/printables", titleKey: "title", Icon: FileText },
};

// "See all" opens the shelf that holds more of the same kind: the library
// filtered by the book's own category, or the printable shelf (Free, Paid,
// activity packs) filtered by the sheet's category.
function seeAllHref(entityName, category, shelfPath) {
  const cat = String(category || "").trim();
  if (entityName === "Book") {
    return cat ? `/books?category=${encodeURIComponent(cat)}` : "/books";
  }
  if (entityName === "Printable") {
    const base = shelfPath || "/free-printables";
    return cat ? `${base}?category=${encodeURIComponent(cat)}` : base;
  }
  return "/apps";
}

export default function RelatedItems({ entityName, category, currentId, shelfPath }) {
  const [items, setItems] = useState(null);
  // A sheet with no picture of its own shows the cover of the book it belongs
  // to, so its card is never an empty tile.
  const [covers, setCovers] = useState(() => new Map());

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
        if (entityName === "Printable" && related.length > 0) {
          const map = await loadPrintableCovers(related).catch(() => new Map());
          if (!cancelled) setCovers(map);
        }
      } catch {
        if (!cancelled) setItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [entityName, category, currentId]);

  if (!items || items.length === 0) return null;

  const { route, titleKey, Icon } = CONFIG[entityName] || {};
  const seeAllTo = seeAllHref(entityName, category, shelfPath);

  return (
    <section className="mt-12 pt-8 border-t border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center">
            <Icon className="w-4 h-4" />
          </span>
          <h2 className="text-xl font-extrabold text-foreground">You Might Also Like</h2>
        </div>
        <Link
          to={seeAllTo}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5 transition-colors"
        >
          See All <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => {
          const image = covers.get(item.id) || resolveImage(item);
          const href =
            entityName === "Printable"
              ? `/printables/${item.slug || item.id}`
              : `${route}/${item.slug || item.id}`;
          return (
            <Link
              key={item.id}
              to={href}
              className="group rounded-2xl bg-card border border-border overflow-hidden soft-shadow hover:soft-shadow-lg transition-shadow"
            >
              <div className="h-40 bg-muted overflow-hidden">
                {image ? (
                  <Image
                    src={image}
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
          );
        })}
      </div>
    </section>
  );
}