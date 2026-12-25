import React from "react";
import { Link } from "react-router-dom";
import { CreditCard } from "lucide-react";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import { isBookFree, digitalPrice, formatMoney } from "@/lib/bookPricing";
import { digitalPriceOf } from "@/lib/bookPrices";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { useMyPurchases } from "@/hooks/useMyPurchases";

// The Buy control for a paid coloring book. It only ever appears on a book that
// is not free and carries a real stored price, and it starts the app's own
// checkout for this record's id in the same tab — the amount is resolved
// server-side from the same record, so the button can name no price of its own.
// A buyer who already owns the book sees no Buy button.
export default function ColoringBookBuyButton({ book, className = "", iconClass = "w-5 h-5" }) {
  const currency = useVisitorCurrency();
  const { rows, owned } = useMyPurchases();

  if (!book || isBookFree(book)) return null;
  // No stored price means nothing to charge: no dead button.
  if (!digitalPriceOf(book)) return null;
  if (rows && owned(`book:${book.id}`)) return null;

  return (
    <Link
      to={bookCheckoutHref(book.id)}
      data-testid="buy-button"
      className={className}
      title="Buy this coloring book through checkout"
    >
      <CreditCard className={iconClass} aria-hidden="true" />
      Buy · {formatMoney(digitalPrice(book), currency)}
    </Link>
  );
}