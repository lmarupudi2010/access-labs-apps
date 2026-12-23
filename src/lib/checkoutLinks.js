// Where every Buy / Subscribe control sends the buyer: the in-app /Checkout route, which
// starts a Base44 Payments session for exactly that record. The links are built from the
// record ids themselves, never from a stored checkout URL, so a record that is on sale is
// always purchasable and no product or plan can be left pointing at a dead provider link.

export function productCheckoutHref(productId) {
  return `/Checkout?product=${encodeURIComponent(productId)}`;
}

// True when a stored buy_url points back at this site: a relative path, or one of the
// app's own domains. Such a link is not an outside shop, so it is handled in this tab
// from the record's id instead of opening a second tab (which a popup blocker can stop).
export function isOwnSiteHref(href) {
  const value = String(href || "").trim();
  if (!value) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://accesslabsapps.com";
    const host = new URL(value, origin).hostname.toLowerCase().replace(/^www\./, "");
    const here = typeof window !== "undefined" ? window.location.hostname.toLowerCase().replace(/^www\./, "") : "";
    return (
      (!!here && host === here) ||
      host === "accesslabsapps.com" ||
      host.endsWith(".accesslabsapps.com") ||
      host === "safe-haven-labs.base44.app"
    );
  } catch {
    return false;
  }
}

export function bookCheckoutHref(bookId) {
  return `/Checkout?book=${encodeURIComponent(bookId)}`;
}

// The join link for a whole plan record: the checkout link the tier itself
// carries when it has one, otherwise the in-app checkout built from its id and
// term. Either way the amount is resolved server-side from this same record.
// A rupee checkout is used only when that term has its own rupee amount. With
// no rupee price, the link stays in dollars so a dollar figure is never sent
// to a checkout marked currency=INR.
export function planChargeCurrency(plan, term = "monthly", currency = "USD") {
  if (currency !== "INR") return "USD";
  const amount = Number(term === "yearly" ? plan?.yearly_inr : term === "monthly" ? plan?.monthly_inr : NaN);
  return Number.isFinite(amount) && amount > 0 ? "INR" : "USD";
}

export function planHrefForRecord(plan, term = "monthly", currency = "USD") {
  const charge = planChargeCurrency(plan, term, currency);
  const stored = charge === "INR"
    ? (term === "yearly" ? plan?.checkout_yearly_inr_url : plan?.checkout_monthly_inr_url)
    : (term === "yearly" ? plan?.checkout_yearly_url : plan?.checkout_monthly_url);
  const href = String(stored || "").trim();
  if (href) return href;
  return planCheckoutHref(plan?.id, term, charge);
}

export function planCheckoutHref(planId, term = "monthly", currency) {
  const link = `/Checkout?plan=${encodeURIComponent(planId)}&term=${encodeURIComponent(term)}`;
  // A visitor shown rupee prices carries that currency on the link; /Checkout resolves the
  // amount from the plan record either way, so this only names the variant they were shown.
  return currency === "INR" ? `${link}&currency=INR` : link;
}