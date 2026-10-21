import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";

// Three other digital products, bundles first, for the product page.
export default function YouMayAlsoLike({ currentId }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let cancelled = false;
    base44.entities.DigitalProduct
      .filter({ isPublished: true }, "-created_date", 50)
      .then((rows) => {
        if (cancelled) return;
        const others = (rows || []).filter((p) => p.id !== currentId);
        const bundles = others.filter((p) => p.category === "Bundle");
        const rest = others
          .filter((p) => p.category !== "Bundle")
          .sort((a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity));
        setItems([...bundles, ...rest].slice(0, 3));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentId]);

  if (items.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground mb-5">You may also like</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((product) => (
          <DigitalCatalogCard key={product.id} item={product} />
        ))}
      </div>
    </section>
  );
}