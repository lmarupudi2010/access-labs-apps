import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";
import { isPlatformAuthorized } from "../../shared/functionAuth.ts";
import {
  endMembership,
  expireAbandonedPurchases,
  expireEndedMemberships,
  membershipHealthReport,
  recordSubscriptionPayment,
  resumeMembership,
} from "../../shared/membershipLifecycle.js";
import { claimAwaitingPurchases } from "../../shared/purchaseFulfillment.js";

// The membership lifecycle, driven by workflows that run as the app's admin:
//
//   action "event"    a subscription event from the payments platform (Membership Subscription
//                     Events workflow): { event_type: "subscription_canceled" | "subscription_paused"
//                     | "subscription_resumed", subscription_id }
//   action "payment"  a successful subscription payment, to track renewals (Membership Renewal
//                     Tracking workflow): { subscription_id, occurred_at }
//   action "sweep"    hourly safety net (Membership Maintenance workflow): ends memberships whose
//                     paid period has run out, marks abandoned checkouts expired, and reports
//                     renewals gone quiet and payments held for an account. { dryRun: true } only
//                     reports what it would change.
//   action "claim"    grants payments held for a buyer who has now signed in (Claim Purchases On
//                     Sign-In workflow): { user_id }
//
// Nothing here deletes a record. Authorization: an authenticated admin identity
// (shared/functionAuth.ts); the workflows run as their admin creator.

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: "unauthorized" }, { status: 403 });
    }
    const body = (await req.json().catch(() => ({}))) || {};
    const db = base44.asServiceRole;
    const action = String(body.action || (body.event_type ? "event" : "sweep"));

    if (action === "event") {
      const subscriptionId = String(body.subscription_id || "").trim();
      const eventType = String(body.event_type || "");
      if (!subscriptionId) return Response.json({ ok: true, skipped: "missing_subscription_id" });
      if (eventType === "subscription_resumed") {
        return Response.json({ ok: true, ...(await resumeMembership(db, { subscriptionId })) });
      }
      if (eventType === "subscription_paused") {
        return Response.json({ ok: true, ...(await endMembership(db, { subscriptionId, kind: "paused" })) });
      }
      if (eventType === "subscription_canceled") {
        // A paused status on this event (PayPal) is also "no access until resumed".
        const kind = body.subscription_status === "paused" ? "paused" : "canceled";
        return Response.json({ ok: true, ...(await endMembership(db, { subscriptionId, kind })) });
      }
      return Response.json({ ok: true, skipped: "unhandled_event" });
    }

    if (action === "payment") {
      const subscriptionId = String(body.subscription_id || "").trim();
      if (!subscriptionId) return Response.json({ ok: true, skipped: "missing_subscription_id" });
      return Response.json({
        ok: true,
        ...(await recordSubscriptionPayment(db, { subscriptionId, paidAt: body.occurred_at || null })),
      });
    }

    if (action === "claim") {
      const userId = String(body.user_id || "").trim();
      if (!userId) return Response.json({ ok: true, skipped: "missing_user_id" });
      const user = await db.entities.User.get(userId).catch(() => null);
      if (!user) return Response.json({ ok: true, skipped: "user_not_found" });
      return Response.json({ ok: true, ...(await claimAwaitingPurchases(db, user)) });
    }

    if (action === "sweep") {
      const dryRun = body.dryRun === true;
      const memberships = await expireEndedMemberships(db, { dryRun });
      const purchases = await expireAbandonedPurchases(db, { dryRun });
      const health = await membershipHealthReport(db);
      if (health.staleRenewals.length || health.awaitingAccount.length) {
        console.error("membershipLifecycle: needs attention", {
          staleRenewals: health.staleRenewals.length,
          awaitingAccount: health.awaitingAccount.length,
        });
      }
      return Response.json({ ok: true, dryRun, memberships, purchases, health });
    }

    return Response.json({ error: "unknown_action" }, { status: 400 });
  } catch (error) {
    return internalError(error, "membershipLifecycle");
  }
}
