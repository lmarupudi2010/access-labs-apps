import React from "react";
import PrintableCard from "@/components/shared/PrintableCard";
import SectionHeading from "@/components/home/SectionHeading";

export default function PrintablesSection({ setting, items }) {
  const list = items || [];
  return (
    <section id="printables" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <SectionHeading
        title={setting?.printablesSectionTitle}
        viewAllLabel="Browse all printables"
        viewAllTo="/free-unpaid-printables"
      />
      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
          No printables published yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {list.map((p) => (
            <PrintableCard key={p.id} item={p} />
          ))}
        </div>
      )}
    </section>
  );
}