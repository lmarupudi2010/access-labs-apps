// A checkout starts only from a buyer's own click. Opening /Checkout (a crawler, a link
// preview, a reload, the back button) must never create a Wix session or a pending
// Base44Purchase row, so create-checkout refuses any request that does not carry this
// intent. Mirrored for the browser by src/lib/checkoutIntent.js. Keep the two copies in step.

export const BUYER_CLICK_INTENT = "buyer_click";

export function hasBuyerIntent(body) {
  return !!body && body.intent === BUYER_CLICK_INTENT;
}
