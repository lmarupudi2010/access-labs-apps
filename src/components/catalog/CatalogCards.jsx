import React from "react";
import { Smartphone, BookOpen, FileText, Download, ArrowRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

function Media({ src, alt, Icon, className = "h-44" }) {
  return (
    <div className={`relative ${className} bg-muted overflow-hidden`}>
      {src ? (
        <Image src={src} alt={alt} className="w-full h-full object-cover" fittingType="fill" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
          <Icon className="w-10 h-10" strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

export function AppCard({ app }) {
  const price =
    app.price == null
      ? null
      : app.price === 0
      ? "Free"
      : `$${app.price}${app.billingPeriod === "month" ? "/mo" : app.billingPeriod === "year" ? "/yr" : ""}`;
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Media src={app.imageUrl} alt={app.name} Icon={Smartphone} />
      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl font-bold text-foreground">{app.name}</h3>
          {price && <span className="text-sm font-bold text-primary whitespace-nowrap">{price}</span>}
        </div>
        {hasText(app.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">{app.description}</p>
        )}
        <div className="mt-5">
          {hasText(app.ctaUrl) ? (
            <a
              href={app.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent"
            >
              Learn More <ArrowRight className="w-4 h-4" />
            </a>
          ) : (
            <span className="text-sm font-semibold text-muted-foreground/50">Learn More</span>
          )}
        </div>
      </div>
    </article>
  );
}

export function BookCard({ book }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <div className="relative h-56 bg-muted overflow-hidden">
        <Media src={book.coverImageUrl} alt={book.title} Icon={BookOpen} className="h-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/85 via-foreground/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
          <div className="text-primary-foreground text-xs font-medium leading-snug">
            {hasText(book.themes) && <div>{book.themes}</div>}
            {hasText(book.ageRange) && <div className="opacity-80 mt-0.5">{book.ageRange}</div>}
          </div>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{book.title}</h3>
        {hasText(book.author) && <p className="text-sm text-muted-foreground mt-1">by {book.author}</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-foreground">
            {book.isFree ? "Free" : book.price != null ? `$${book.price}` : ""}
          </span>
          {hasText(book.buyUrl) ? (
            <a
              href={book.buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Buy Now
            </a>
          ) : (
            <span className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed">
              Buy Now
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export function DigitalCard({ item }) {
  const hasDownload = hasText(item.downloadUrl);
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Media src={item.imageUrl} alt={item.title} Icon={FileText} className="h-40" />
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
              <Download className="w-4 h-4" /> Get It Free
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