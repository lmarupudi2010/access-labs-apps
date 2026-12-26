import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { isColoringBook } from "@/lib/coloringBooks";
import { promoPassToken } from "@/lib/promoPass";
import { bookSaleBlocked } from "@/lib/bookSaleReady";

// Compact purchase / owned state for catalog book cards. A locked book is bought through the
// app's own Base44 Payments checkout, and the purchase unlocks the read-along on the buyer's
// account once the payments webhook confirms it.
export default function BookCardPurchase({ book }) {
  const navigate = useNavigate();
  const [state, setState] = useState("checking"); // checking | accessible | locked | notready

  useEffect(() => {
    if (!book || isColoringBook(book)) return;
    if (book.isFree) {
      setState("accessible");
      return;
    }
    let cancelled = false;
    setState("checking");
    (async () => {
      try {
        const res = await base44.functions.invoke("verifyBookAccess", {
          bookId: book.id,
          guestPassToken: promoPassToken(),
        });
        if (cancelled) return;
        if (await bookSaleBlocked(book.id, res.data)) setState("notready");
        else setState(res.data && res.data.hasAccess ? "accessible" : "locked");
      } catch {
        if (!cancelled) setState("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book]);

  // A coloring book is a printable: download or print it, never read it aloud.
  if (isColoringBook(book)) {
    return <ColoringBookActions book={book} compact />;
  }

  if (state === "checking") {
    return (
      <span className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-semibold">
        …
      </span>
    );
  }

  if (state === "notready") {
    return (
      <span className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-semibold">
        Not ready yet
      </span>
    );
  }

  if (state === "accessible") {
    return (
      <Link
        to={`/read-along/${book.id}`}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
      >
        <Headphones className="w-4 h-4" /> Read
      </Link>
    );
  }

  return (
    <button
      type="button"
      data-testid="buy-button"
      // Checkout is open to everyone, exactly as it is from the book's own page
      // and the shop: a visitor buys first and creates an account afterwards, and
      // the purchase is claimed by the email they paid with.
      onClick={() => navigate(bookCheckoutHref(book.id))}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
    >
      Buy Now
    </button>
  );
}