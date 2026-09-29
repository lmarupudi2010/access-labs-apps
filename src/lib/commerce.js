// Stripe is not connected on this app yet, so every subscribe / purchase entry
// point stays unavailable: no visitor is sent into a checkout that cannot
// complete. Flip this to true only once payment, entitlement and delivery work
// end to end on the published site.
export const COMMERCE_ENABLED = false;