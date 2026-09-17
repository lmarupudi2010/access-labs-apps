import React from "react";
import { Download, FileText } from "lucide-react";
import { Image } from "@/components/ui/image";
import SectionHeading from "@/components/home/SectionHeading";
import { hasText } from "@/lib/homeUtils";

function ProductCard({ item }) {
  const hasDownload = hasText(item.downloadUrl);
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300">
      <div className="relative h-40 bg-muted overflow-hidden">
        {item.imageUrl ? (
          <Image src={item.imageUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <FileText className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{item.title}</h3>
        {hasText(item.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
        )}
        <div className="mt-4">
          {hasDownload ? (
            <a
              href={item.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-semibold hover:bg-accent/90 transition-colors"
            >
              <Download className="w-4 h-4" />
              Get It Free
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed">
              Coming Soon
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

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
          {list.map((p) => <ProductCard key={p.id} item={p} />)}
        </div>
      )}
    </section>
  );
}