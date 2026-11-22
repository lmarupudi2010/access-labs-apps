import React from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { formatDigitalPrice } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

// The card quotes the digital edition price — the same figure every other book
// card shows — and nothing at all in a store build, which carries no prices.
const priceLabel = (book, currency, storeBuild) => {
  if (storeBuild) return null;
  return formatDigitalPrice(book, currency);
};

// One card in the hand-picked featured carousel: cover, title, and a single
// primary action — Buy when the book has its own buy link, otherwise Read for
// Me when the read-along is on. With neither, the card is the title alone.
export default function CarouselBookCard({ book }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const buyUrl = typeof book.buy_url === "string" ? book.buy_url.trim() : "";
  const price = priceLabel(book, currency, storeBuild);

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
        <RecordImage record={book} title={book.title} kind="cover" icon={BookOpen} fit="contain" />
      </div>

      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-bold text-foreground leading-tight line-clamp-2">{book.title}</h3>
        {price && <p className="mt-2 text-sm font-semibold text-primary">{price}</p>}
        {action && <div className="mt-auto pt-4">{action}</div>}
      </div>
    </article>
  );
}