import { base44 } from "@/api/base44Client";

// Starts an All Access subscription checkout through Base44 Payments and returns the URL to
// send the buyer to (or null when checkout could not be started). Only the plan key is sent:
// the server resolves the plan's price from the site's own settings, so it can never be
// tampered with from here. `plan` is "monthly" or "annual".
export async function startSubscriptionCheckout(plan = "monthly") {
  const res = await base44.functions.invoke("create-checkout", { productId: `all_access_${plan}` });
  return (res && res.data && res.data.redirectUrl) || null;
}