// Per-book purchases still run through Stripe, which is not connected on this app, so
// those entry points stay unavailable: no visitor is sent into a checkout that cannot
// complete. Flip this to true only once per-book payment, entitlement and delivery work
// end to end on the published site.
export const COMMERCE_ENABLED = false;

// All Access subscriptions run through Base44 Payments, whose checkout is wired, so the
// subscribe / renew entry points are live.
export const SUBSCRIPTIONS_ENABLED = true;