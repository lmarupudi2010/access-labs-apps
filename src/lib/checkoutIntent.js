// Browser side of base44/shared/checkoutIntent.js. Keep the two copies in step.
//
// create-checkout only opens a payment session (and writes the pending purchase) when the
// request says the buyer pressed the pay button, so every start-checkout call goes through here.

export const BUYER_CLICK_INTENT = "buyer_click";

export function withBuyerIntent(payload) {
  return { ...(payload || {}), intent: BUYER_CLICK_INTENT };
}
