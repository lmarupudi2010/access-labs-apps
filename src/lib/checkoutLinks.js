// Where every Buy / Subscribe control sends the buyer: the in-app /Checkout route, which
// starts a Base44 Payments session for exactly that record. The links are built from the
// record ids themselves, never from a stored checkout URL, so a record that is on sale is
// always purchasable and no product or plan can be left pointing at a dead provider link.

export function productCheckoutHref(productId) {
  return `/Checkout?product=${encodeURIComponent(productId)}`;
}

export function bookCheckoutHref(bookId) {
  return `/Checkout?book=${encodeURIComponent(bookId)}`;
}

export function planCheckoutHref(planId, term = "monthly", currency) {
  const link = `/Checkout?plan=${encodeURIComponent(planId)}&term=${encodeURIComponent(term)}`;
  // A visitor shown rupee prices carries that currency on the link; /Checkout resolves the
  // amount from the plan record either way, so this only names the variant they were shown.
  return currency === "INR" ? `${link}&currency=INR` : link;
}