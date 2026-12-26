import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Lock, Headphones } from "lucide-react";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import BookFormatPrices from "@/components/books/BookFormatPrices";
import { base44 } from "@/api/base44Client";
import { ageText } from "@/lib/ageBands";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import ColoringPrintButton from "@/components/books/ColoringPrintButton";
import { isColoringBook } from "@/lib/coloringBooks";
import { promoPassToken } from "@/lib/promoPass";
import { displayTitle } from "@/lib/displayTitle";

// Card for the Read-Along Library. Checks entitlement via verifyBookAccess:
// - Free or accessible books link straight to the read-along reader.
// - Locked (unpurchased premium) books show a lock overlay and link to the
//   book detail page for checkout — never to the premium reader content.
export default function ReadAlongLibraryCard({ book }) {
  const [state, setState] = useState("checking"); // checking | accessible | locked


  useEffect(() => {
    if (!book) return;
    if (book.isFree === true) {
      setState("accessible");
      return;
    }
    let cancelled = false;
    setState("checking");
    (async () => {
      try {
        // The same free-week pass the reader uses, so a redeemed visitor sees
        // "Read Along" rather than the Members lock.
        const res = await base44.functions.invoke("verifyBookAccess", {
          bookId: book.id,
          guestPassToken: promoPassToken(),
        });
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
        <div className="relative aspect-[2/3] bg-muted overflow-hidden">
          <BookCover
            record={book}
            title={displayTitle(book.title)}
            alt={`Cover of ${displayTitle(book.title)}${book.author ? ` by ${book.author}` : ""}`}
            zoom
          />
          {/* Free badge */}
          {book.isFree === true && (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold shadow">
              Free
            </span>
          )}
          {/* Lock overlay for locked premium books */}
          {state === "locked" && (
            <div className="absolute inset-0 bg-foreground/55 flex items-center justify-center">
              <div className="flex flex-col items-center gap-1.5 text-primary-foreground">
                <Lock className="w-7 h-7" strokeWidth={2} />
                <span className="text-xs font-semibold">Members</span>
              </div>
            </div>
          )}
        </div>
      </Link>
      <div className="p-5 flex flex-col flex-1">
        <Link to={linkTo}>
          <h3 className="text-lg font-bold text-foreground leading-tight hover:text-primary transition-colors">
            {displayTitle(book.title)}
          </h3>
        </Link>
        {ageText(book) && (
          <p className="text-sm text-muted-foreground mt-1">{ageText(book)}</p>
        )}
        {/* The level the filter matches, said the way a parent reads it. */}
        <ReadingLevelBadge book={book} className="mt-2 self-start" />
        <div className="mt-4 flex items-center justify-between gap-3">
          <BookFormatPrices book={book} />
          {isColoringBook(book) ? (
            // A coloring book is a printable, not a read-along: it offers Print.
            <ColoringPrintButton book={book} />
          ) : isAccessible ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-semibold">
              <Headphones className="w-4 h-4" /> Read Along
            </span>
          ) : state === "locked" ? (
            <Link
              to={linkTo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-muted-foreground text-sm font-semibold hover:bg-primary/10 hover:text-primary transition-colors"
            >
              <Lock className="w-4 h-4" /> Unlock
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">…</span>
          )}
        </div>
        {/* What "Unlock" means, said right beside the button. */}
        {state === "locked" && (
          <p className="mt-2 text-xs text-muted-foreground leading-snug">
            Unlock means buying this book on its own, or{" "}
            <Link to="/membership" className="font-semibold text-primary underline underline-offset-2">
              joining the membership
            </Link>{" "}
            for every book in the library.
          </p>
        )}
      </div>
    </article>
  );
}