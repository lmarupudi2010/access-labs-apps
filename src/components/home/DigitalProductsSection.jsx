import React from "react";
import DigitalProductCard from "@/components/shared/DigitalProductCard";
import SectionHeading from "@/components/home/SectionHeading";

export default function DigitalProductsSection({ setting, items }) {
  const list = items || [];
  return (
    <section id="digital" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <SectionHeading title={setting?.digitalSectionTitle} />
      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
          No digital products published yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {list.map((p) => (
            <DigitalProductCard key={p.id} item={p} />
          ))}
        </div>
      )}
    </section>
  );
}