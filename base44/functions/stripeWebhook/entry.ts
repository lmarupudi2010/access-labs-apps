import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { secrets } from 'base44:runtime';
import { secureEquals } from '../../shared/secureCompare.ts';

// Verifies the Stripe webhook signature using Web Crypto (no external SDK needed).
async function verifyStripeSignature(body, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = sigHeader.split(',').reduce((acc, p) => {
    const idx = p.indexOf('=');
    if (idx > -1) acc[p.slice(0, idx).trim()] = p.slice(idx + 1);
    return acc;
  }, {});
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) return false;
  const age = Math.abs(Date.now() / 1000 - parseInt(t, 10));
  if (age > 300) return false;
  const payload = `${t}.${body}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const computed = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return secureEquals(computed, v1);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const secret = secrets.get('STRIPE_WEBHOOK_SECRET');
    const sig = req.headers.get('stripe-signature');
    const rawBody = await req.text();
    const valid = await verifyStripeSignature(rawBody, sig, secret);
    if (!valid) return Response.json({ error: 'Invalid signature' }, { status: 400 });
    const event = JSON.parse(rawBody);
    const now = new Date().toISOString();
    const obj = event.data && event.data.object;
    const md = (obj && obj.metadata) || {};
    const userId = md.userId;
    let planName = 'All Access';
    try {
      const plans = await base44.asServiceRole.entities.SubscriptionPlan.filter({ tier: 'all_access' });
      if (plans && plans.length > 0 && plans[0].plan_name) planName = plans[0].plan_name;
    } catch { /* keep default */ }

    if (event.type === 'checkout.session.completed') {
      if (obj.mode === 'subscription') {
        if (userId) {
          const subId = obj.subscription;
          const existing = subId
            ? await base44.asServiceRole.entities.UserSubscription.filter({ subscriptionId: subId })
            : [];
          if (!existing || existing.length === 0) {
            await base44.asServiceRole.entities.UserSubscription.create({
              userId,
              planName,
              status: 'active',
              startedDate: now,
              currentPeriodEnd: obj.current_period_end
                ? new Date(obj.current_period_end * 1000).toISOString()
                : null,
              subscriptionId: subId || null,
            });
          }
        }
      } else {
        // One-time book purchase -> create an active entitlement.
        const bookId = md.bookId;
        if (userId && bookId) {
          const existing = await base44.asServiceRole.entities.BookEntitlement.filter({
            userId,
            bookId,
            status: 'active',
          });
          if (!existing || existing.length === 0) {
            await base44.asServiceRole.entities.BookEntitlement.create({
              userId,
              bookId,
              accessType: 'purchase',
              purchaseId: obj.id,
              status: 'active',
              purchaseDate: now,
              accessExpiration: null,
              subscriptionId: null,
            });
          }
        }
      }
    } else if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated') {
      const sub = obj;
      const subUserId = (sub.metadata && sub.metadata.userId) || userId;
      if (subUserId) {
        const existing = await base44.asServiceRole.entities.UserSubscription.filter({ subscriptionId: sub.id });
        const isActive = ['active', 'trialing', 'past_due'].includes(sub.status);
        const payload = {
          userId: subUserId,
          planName,
          status: isActive ? 'active' : 'expired',
          startedDate: sub.start_date ? new Date(sub.start_date * 1000).toISOString() : now,
          currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
          subscriptionId: sub.id,
        };
        if (existing && existing.length > 0) {
          await base44.asServiceRole.entities.UserSubscription.update(existing[0].id, payload);
        } else {
          await base44.asServiceRole.entities.UserSubscription.create(payload);
        }
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const sub = obj;
      const existing = await base44.asServiceRole.entities.UserSubscription.filter({ subscriptionId: sub.id });
      if (existing && existing.length > 0) {
        await base44.asServiceRole.entities.UserSubscription.update(existing[0].id, { status: 'expired' });
      }
    } else if (event.type === 'charge.refunded') {
      // Mark the matching purchase entitlement refunded.
      const purchaseId = obj.metadata && obj.metadata.checkout_session_id;
      if (purchaseId) {
        const existing = await base44.asServiceRole.entities.BookEntitlement.filter({ purchaseId });
        if (existing && existing.length > 0) {
          await base44.asServiceRole.entities.BookEntitlement.update(existing[0].id, { status: 'refunded' });
        }
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    return internalError(error, "stripeWebhook");
  }
}