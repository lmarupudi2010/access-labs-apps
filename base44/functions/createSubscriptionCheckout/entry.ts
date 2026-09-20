import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { secrets } from 'base44:runtime';
import { safeCheckoutUrl } from '../../shared/safeRedirectUrl.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const STRIPE_SECRET_KEY = secrets.get('STRIPE_SECRET_KEY');
    if (!STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe is not configured yet' }, { status: 500 });
    const currency = (secrets.get('STRIPE_CURRENCY') || 'usd').toLowerCase();
    let priceCents = parseInt(secrets.get('STRIPE_SUBSCRIPTION_PRICE_CENTS') || '499', 10);
    let planName = secrets.get('STRIPE_SUBSCRIPTION_PLAN_NAME') || 'All Access Books';
    // Admin-managed plan config (SiteSetting) takes precedence over secrets.
    try {
      const settings = await base44.asServiceRole.entities.SiteSetting.list();
      const s = settings && settings[0];
      if (s) {
        if (s.subscriptionPlanName) planName = s.subscriptionPlanName;
        if (s.subscriptionPrice && s.subscriptionPrice > 0) priceCents = Math.round(s.subscriptionPrice * 100);
      }
    } catch { /* fall back to secrets */ }

    const origin = new URL(req.url).origin;
    const body = await req.json().catch(() => ({}));
    const successUrl = safeCheckoutUrl(body.successUrl, `${origin}/Browse?subscribed=1`, origin);
    const cancelUrl = safeCheckoutUrl(body.cancelUrl, `${origin}/Browse`, origin);

    const params = new URLSearchParams();
    params.append('payment_method_types[]', 'card');
    params.append('line_items[0][price_data][currency]', currency);
    params.append('line_items[0][price_data][unit_amount]', String(priceCents));
    params.append('line_items[0][price_data][recurring][interval]', 'month');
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
    return Response.json({ error: error.message }, { status: 500 });
  }
}