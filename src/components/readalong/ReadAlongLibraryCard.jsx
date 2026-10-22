import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Lock, Headphones } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { formatDigitalPrice } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { base44 } from "@/api/base44Client";

// Card for the Read-Along Library. Checks entitlement via verifyBookAccess:
// - Free or accessible books link straight to the read-along reader.
// - Locked (unpurchased premium) books show a lock overlay and link to the
//   book detail page for checkout — never to the premium reader content.
export default function ReadAlongLibraryCard({ book }) {
  const [state, setState] = useState("checking"); // checking | accessible | locked
  const currency = useVisitorCurrency();

  useEffect(() => {
    if (!book) return;
    if (book.isFree || book.price === 0) {
      setState("accessible");
      return;
    }
    let cancelled = false;
    setState("checking");
    (async () => {
      try {
        const res = await base44.functions.invoke("verifyBookAccess", { bookId: book.id });
        if (cancelled) return;
        setState(res.data && res.data.hasAccess ? "accessible" : "locked");
      } catch {
        if (!cancelled) setState("locked");
      }
    })();
    return () => { cancelled = true; };
  }, [book]);

  const isAccessible = state === "accessible";
  const linkTo = isAccessible ? `/read-along/${book.id}` : `/Catalog/Books/${book.id}`;

  return (
    <article className="group relative rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={linkTo} className="block">
        <div className="relative h-56 bg-muted overflow-hidden">
          {book.coverImageUrl ? (
            <Image
              src={book.coverImageUrl}
              alt={`Cover of ${book.title} by Namu Marupudi`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
              <BookOpen className="w-10 h-10" strokeWidth={1.5} />
            </div>
          )}
          {/* Free badge */}
          {(book.isFree || book.price === 0) && (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold shadow">
              Free
            </span>
          )}
          {/* Lock overlay for locked premium books */}
          {state === "locked" && (
            <div className="absolute inset-0 bg-foreground/55 flex items-center justify-center">
              <div className="flex flex-col items-center gap-1.5 text-primary-foreground">
                <Lock className="w-7 h-7" strokeWidth={2} />
                <span className="text-xs font-semibold">Premium</span>
              </div>
            </div>
          )}
        </div>
      </Link>
      <div className="p-5 flex flex-col flex-1">
        <Link to={linkTo}>
          <h3 className="text-lg font-bold text-foreground leading-tight hover:text-primary transition-colors">
            {book.title}
          </h3>
        </Link>
        {hasText(book.ageRange) && (
          <p className="text-sm text-muted-foreground mt-1">{book.ageRange}</p>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-foreground">
            {formatDigitalPrice(book, currency)}
          </span>
          {isAccessible ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-semibold">
              <Headphones className="w-4 h-4" /> Read Along
            </span>
          ) : state === "locked" ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-muted-foreground text-sm font-semibold">
              <Lock className="w-4 h-4" /> Unlock
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">…</span>
          )}
        </div>
      </div>
    </article>
  );
}