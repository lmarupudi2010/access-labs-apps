import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";

// The price is only ever shown when the record carries a real one, so a card can
// never advertise a figure the book does not have.
const priceLabel = (book) => {
  if (book.isFree === true) return "Free";
  const price = Number(book.price);
  if (!Number.isFinite(price) || price <= 0) return null;
  return `$${price % 1 === 0 ? price : price.toFixed(2)}`;
};

// One card in the hand-picked featured carousel: cover, title, and a single
// primary action — Buy when the book has its own buy link, otherwise Read for
// Me when the read-along is on. With neither, the card is the title alone.
export default function CarouselBookCard({ book }) {
  const [coverFailed, setCoverFailed] = useState(false);

  const cover = typeof book.coverImageUrl === "string" ? book.coverImageUrl.trim() : "";
  const buyUrl = typeof book.buy_url === "string" ? book.buy_url.trim() : "";
  const price = priceLabel(book);

  const action = buyUrl ? (
    <a
      href={buyUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
    >
      Buy
    </a>
  ) : book.readAlongEnabled === true ? (
    <Link
      to={`/read-along/${book.id}`}
      className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-xl bg-accent/15 text-accent-foreground text-sm font-semibold border border-accent/30 hover:bg-accent/25 transition-colors"
    >
      Read for Me
    </Link>
  ) : null;

  return (
    <article className="snap-start shrink-0 w-[240px] sm:w-[260px] rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col">
      <div className="relative aspect-[3/4] bg-muted overflow-hidden">
        {cover && !coverFailed ? (
          <Image
            src={cover}
            alt={`${book.title} cover`}
            fittingType="fill"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-center"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-muted text-muted-foreground/60">
            <BookOpen className="w-9 h-9" strokeWidth={1.5} />
            <span className="text-[11px] font-semibold uppercase tracking-wide">No cover yet</span>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-bold text-foreground leading-tight line-clamp-2">{book.title}</h3>
        {price && <p className="mt-2 text-sm font-semibold text-primary">{price}</p>}
        {action && <div className="mt-auto pt-4">{action}</div>}
      </div>
    </article>
  );
}