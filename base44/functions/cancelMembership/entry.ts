import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { endMembership, scheduleMembershipEnd } from "../../shared/membershipLifecycle.js";

// Cancel the signed-in member's own subscription. The subscription id is never
// taken from the request: it is read from the member's own active
// UserSubscription row (written by the payments webhook), so a caller can only
// ever cancel their own membership.
//
// Default is a soft cancel — auto-renewal stops and the member keeps access
// until the period they already paid for ends (Wix returns that date as
// `cancellationDate`; it is stored on the membership rows, and access stops there even if
// no "ended" event ever arrives). `immediate: true` ends it now.
export default async function (req: Request) {
  try {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: "Please sign in to manage your membership" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const immediate = body?.immediate === true;
    const reason = typeof body?.reason === "string" ? body.reason.slice(0, 500) : undefined;

    const WIX_API_KEY = Deno.env.get("WIX_PAYMENTS_API_KEY") || Deno.env.get("WIX_CHECKOUT_API_KEY");
    const WIX_SITE_ID = Deno.env.get("WIX_PAYMENTS_SITE_ID") || Deno.env.get("WIX_CHECKOUT_SITE_ID");
    if (!WIX_API_KEY || !WIX_SITE_ID) {
      console.error("cancelMembership: payment credentials are not configured");
      return Response.json({ error: "Payments are not configured" }, { status: 500 });
    }

    const db = base44.asServiceRole;
    const subs = await db.entities.UserSubscription.filter({ userId: user.id }).catch(() => []);
    const active = (subs || []).find((s: any) => s.status === "active");
    const subscriptionId = active?.subscriptionId;
    if (!active || !subscriptionId) {
      return Response.json({ error: "No active membership to cancel" }, { status: 404 });
    }

    const res = await fetch(
      `https://www.wixapis.com/payments/base44/v1/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: WIX_API_KEY,
          "wix-site-id": WIX_SITE_ID,
        },
        body: JSON.stringify({ subscription_id: subscriptionId, reason, immediate }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      const detail = await res.text();
      console.error("cancelMembership: provider refused the cancellation", { status: res.status, detail });
      return Response.json(
        { error: "We could not cancel the membership with the payment provider. Please contact support." },
        { status: 502 }
      );
    }

    const data = await res.json().catch(() => ({}));
    const providerStatus = data?.subscription?.status || (immediate ? "CANCELED" : "ACTIVE");
    const cancellationDate: string | null = data?.subscription?.cancellationDate || null;

    // Soft cancel: the member keeps access until the paid period ends. The end date is stored
    // on the UserSubscription and ClubMember rows, which the access checks and the hourly
    // sweep both honour; Wix's ended event switches the rows off at that moment too.
    // Immediate cancel: revoke now, on both rows (the webhook repeating it changes nothing).
    if (immediate) {
      await endMembership(db, { subscriptionId, kind: "canceled", force: true });
    } else {
      await scheduleMembershipEnd(db, { subscriptionId, endsAt: cancellationDate });
    }

    console.log("cancelMembership: cancelled", { userId: user.id, immediate, providerStatus });
    return Response.json({ ok: true, immediate, providerStatus, accessUntil: immediate ? null : cancellationDate });
  } catch (error: any) {
    console.error("cancelMembership failed", error);
    return Response.json({ error: error?.message || "Could not cancel the membership" }, { status: 500 });
  }
}