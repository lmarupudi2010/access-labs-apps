import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { secrets } from 'base44:runtime';
import { safeCheckoutUrl } from '../../shared/safeRedirectUrl.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const STRIPE_SECRET_KEY = secrets.get('STRIPE_SECRET_KEY');
    if (!STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe is not configured yet' }, { status: 500 });

    // Read plan config from the SubscriptionPlan entity (tier = all_access).
    let planName = 'All Access';
    let priceCents = 29900; // fallback 299 INR
    let currency = 'inr';
    let interval = 'month';
    try {
      const plans = await base44.asServiceRole.entities.SubscriptionPlan.filter({ tier: 'all_access' });
      const plan = plans && plans[0];
      if (plan) {
        if (plan.is_active === false) {
          return Response.json({ error: 'This subscription plan is not currently available.' }, { status: 403 });
        }
        planName = plan.plan_name || planName;
        if (plan.price_inr && plan.price_inr > 0) priceCents = Math.round(plan.price_inr * 100);
        if (plan.currency) currency = plan.currency.toLowerCase();
        if (plan.billing_cycle === 'yearly') interval = 'year';
      }
    } catch { /* fall back to defaults */ }

    const origin = new URL(req.url).origin;
    const body = await req.json().catch(() => ({}));
    const successUrl = safeCheckoutUrl(body.successUrl, `${origin}/Browse?subscribed=1`, origin);
    const cancelUrl = safeCheckoutUrl(body.cancelUrl, `${origin}/Browse`, origin);

    const params = new URLSearchParams();
    params.append('payment_method_types[]', 'card');
    params.append('line_items[0][price_data][currency]', currency);
    params.append('line_items[0][price_data][unit_amount]', String(priceCents));
    params.append('line_items[0][price_data][recurring][interval]', interval);
    params.append('line_items[0][price_data][product_data][name]', planName);
    params.append('line_items[0][quantity]', '1');
    params.append('mode', 'subscription');
    params.append('success_url', successUrl);
    params.append('cancel_url', cancelUrl);
    params.append('metadata[userId]', user.id);
    params.append('metadata[type]', 'subscription');
    if (user.email) params.append('customer_email', user.email);

    const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });
    const session = await resp.json();
    if (!resp.ok) return Response.json({ error: (session.error && session.error.message) || 'Stripe error' }, { status: 502 });
    return Response.json({ url: session.url });
  } catch (error) {
    return internalError(error, "createSubscriptionCheckout");
  }
}