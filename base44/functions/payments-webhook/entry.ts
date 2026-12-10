// Base44 Payments fulfillment webhook — base44/functions/payments-webhook/entry.ts
//
// Provided by the platform. Do NOT rewrite the plumbing (JWT verification, envelope parsing,
// purchase resolution, idempotency). Only edit the region marked
// `// ===== APP-SPECIFIC =====` to define what "grant access" means for this app.
//
// It receives Wix `ORDER_APPROVED` events (and optional subscription lifecycle events),
// verifies the RS256 JWT, resolves the buyer's pending Purchase by checkout id, and marks
// it paid exactly once. It pairs with `create-checkout`, which MUST persist
// `checkoutSession.id` on the Purchase — Wix has no custom-metadata field, so the checkout
// id is the ONLY correlation key back to this app's user.

import { createClientFromRequest } from "npm:@base44/sdk";
import { importSPKI, jwtVerify } from "npm:jose@5.9.6";
import { grantBundleEntitlements } from "../../shared/bundleUnlocks.ts";
import { grantGiftAccess, sendGiftEmail } from "../../shared/giftOrder.ts";

// Wix event types (verbatim from Wix docs).
const ORDER_APPROVED = "wix.ecom.v1.order_approved";
const SUBSCRIPTION_CANCELED = "wix.ecom.subscription_contracts.v1.subscription_contract_canceled";
const SUBSCRIPTION_EXPIRED = "wix.ecom.subscription_contracts.v1.subscription_contract_expired";

// Unwrap Wix's triple-nested envelope: the request body is a JWT whose verified
// payload has a `data` JSON string; that parses to an envelope with `eventType` and
// another `data` JSON string; that parses to the event data, which for these events
// wraps the entity in a per-action wrapper (see extractOrder).
function parseWixEnvelope(payload: Record<string, unknown>): { eventType: string; eventData: any } {
  const outer = typeof payload.data === "string" ? JSON.parse(payload.data) : payload.data;
  // eventType lives on the parsed envelope; newer DomainEvent envelopes may also carry it as a
  // top-level JWT claim — fall back to that so the event isn't misrouted to the ignore branch.
  const eventType: string = outer?.eventType ?? (payload.eventType as string) ?? "";
  const eventData = typeof outer?.data === "string" ? JSON.parse(outer.data) : outer?.data;
  return { eventType, eventData };
}

// order_approved is an ACTION event: the order is at `actionEvent.body.order`
// (per the Wix docs' sample payload, where `order.checkoutId === checkoutSession.id`).
// The flat `order` / `entity` forms are fallbacks for the other envelope variants Wix emits.
function extractOrder(eventData: any): any | null {
  return eventData?.actionEvent?.body?.order ?? eventData?.order ?? eventData?.entity ?? null;
}

// The buyer's email, as entered on Wix's hosted checkout page. This is the ONLY identity for an
// anonymous buyer (one who wasn't signed in when create-checkout ran, so appUserId is null). Wix
// exposes it in a few places depending on the flow; check the common ones.
function extractBuyerEmail(order: any): string | null {
  return (
    order?.buyerInfo?.email ??
    order?.billingInfo?.contactDetails?.email ??
    order?.billingInfo?.email ??
    null
  );
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// An approved event is not proof of payment on its own: the order must be
// approved AND paid, at exactly the amount and currency this app's checkout
// asked for. Anything else stays pending and is retried, never granted.
function paymentConfirmed(order: any, purchase: any): boolean {
  const status = String(order?.status || "").toUpperCase();
  const paymentStatus = String(order?.paymentStatus || "").toUpperCase();
  const charged = Number(order?.priceSummary?.total?.amount);
  const expected = Number(purchase?.amount);
  const currency = String(order?.currency || "").toUpperCase();
  const expectedCurrency = String(purchase?.currency || "").toUpperCase();
  return (
    status === "APPROVED" &&
    paymentStatus === "PAID" &&
    Number.isFinite(charged) &&
    Number.isFinite(expected) &&
    Math.abs(charged - expected) < 0.005 &&
    !!currency &&
    currency === expectedCurrency
  );
}

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    // Read per request, never at module scope: the key is stored when the webhook is registered, so
    // a warm isolate that captured it at startup would stay keyless and 500 every ORDER_APPROVED.
    const WEBHOOK_PUBLIC_KEY = Deno.env.get("WIX_CHECKOUT_WEBHOOK_PUBLIC_KEY");
    if (!WEBHOOK_PUBLIC_KEY) {
      // Never process an unverifiable event. Missing key = misconfiguration, not a retry case.
      console.error("payments-webhook: WIX_CHECKOUT_WEBHOOK_PUBLIC_KEY is not set");
      return new Response("Webhook not configured", { status: 500 });
    }

    // The raw body IS the JWT (Wix signs the whole payload, RS256).
    const token = await req.text();

    let payload: Record<string, unknown>;
    try {
      const key = await importSPKI(WEBHOOK_PUBLIC_KEY, "RS256");
      const verified = await jwtVerify(token, key);
      payload = verified.payload as Record<string, unknown>;
    } catch (err) {
      // Signature invalid / malformed. Reject — do NOT grant anything.
      console.error("payments-webhook: JWT verification failed", err);
      return new Response("Invalid signature", { status: 401 });
    }

    const { eventType, eventData } = parseWixEnvelope(payload);
    const base44 = createClientFromRequest(req);
    const db = base44.asServiceRole; // No end user is authenticated on a webhook call.

    if (eventType === ORDER_APPROVED) {
      return await handleOrderApproved(db, eventData);
    }

    if (eventType === SUBSCRIPTION_CANCELED || eventType === SUBSCRIPTION_EXPIRED) {
      return await handleSubscriptionEnded(db, eventData);
    }

    // Unknown/irrelevant event — acknowledge so Wix stops retrying.
    console.log(`payments-webhook: ignoring event ${eventType}`);
    return new Response("OK", { status: 200 });
  } catch (err) {
    // Unexpected failure: 500 tells Wix to retry later (the handler is idempotent, so a
    // retry after a partial failure is safe).
    console.error("payments-webhook: unhandled error", err);
    return new Response("Internal error", { status: 500 });
  }
});

async function handleOrderApproved(db: any, eventData: any): Promise<Response> {
  const order = extractOrder(eventData);
  const checkoutId: string | undefined = order?.checkoutId;
  const orderId: string | undefined = order?.id;
  // Subscription id (if any) — persisted below so SUBSCRIPTION_CANCELED/EXPIRED can later
  // resolve this purchase by subscriptionId and revoke access.
  const subscriptionId: string | undefined = (order?.lineItems ?? [])
    .map((li: any) => li?.subscriptionInfo?.id)
    .find((id: any) => !!id);

  if (!checkoutId) {
    // Nothing to correlate on. Acknowledge to stop retries; log for investigation.
    console.error("payments-webhook: ORDER_APPROVED missing order.checkoutId", { orderId });
    return new Response("OK", { status: 200 });
  }

  // Resolve the pending purchase created by `create-checkout` (join key: checkoutSessionId).
  const matches = await db.entities.Base44Purchase.filter({ checkoutSessionId: checkoutId });
  const purchase = matches?.[0];

  if (!purchase) {
    // The pending Base44Purchase is written by create-checkout before the buyer pays, so a miss
    // here is a transient race (entity not yet visible) — return 500 so Wix retries, rather
    // than ACKing a paid order we can't fulfill. (Wix stops after its retry window.)
    console.warn("payments-webhook: no Base44Purchase for checkoutId yet, asking Wix to retry", { checkoutId, orderId });
    return new Response("Purchase not found yet", { status: 500 });
  }

  // IDEMPOTENCY + terminal states: Wix delivers ORDER_APPROVED more than once, and may deliver
  // a stale approval after a cancellation. Skip if already "paid" (prevents double-grant) or
  // "canceled" (a late approval must not resurrect a revoked subscription).
  if (purchase.status === "paid" || purchase.status === "canceled") {
    console.log("payments-webhook: purchase already terminal, skipping", { checkoutId, status: purchase.status });
    return new Response("OK", { status: 200 });
  }

  // The buyer's email: from create-checkout if they were signed in, otherwise from the Wix order
  // (the only identity an anonymous buyer has). Persisted below and used by the grant block.
  const buyerEmail: string | null = purchase.buyerEmail ?? extractBuyerEmail(order);

  // ===== APP-SPECIFIC =====
  // What "grant access" means for this app, now that Base44 Payments is the only checkout.
  //
  //  · A one-off purchase (a digital download, productId = the DigitalProduct id) or a book
  //    (productId = "book:<id>") needs nothing written here: the paid purchase row IS the
  //    entitlement, and getDigitalDownloadUrl / the book access check read it directly.
  //  · A subscription (a legacy All Access plan key, or "plan:<Plans id>:<term>") both opens
  //    All Access — the UserSubscription row this app's access check reads — and makes the
  //    buyer a member with a Base44-issued member key, so a member unlocks
  //    with no external key to enter.
  //
  // Runs before the purchase is marked paid, and is idempotent: keyed on the stored
  // subscription id and on the member row that is already open, so a duplicate Wix delivery
  // cannot create a second subscription or reset a member's key.
  const parsedKey = String(purchase.productId || "");
  const isSubscription =
    ["all_access_monthly", "all_access_annual", "family_club_monthly"].includes(parsedKey) ||
    parsedKey.startsWith("plan:");
  const planName = purchase.productName
    ? String(purchase.productName)
    : parsedKey === "all_access_annual"
      ? "All Access Books (annual)"
      : "All Access Books";

  let targetUserId: string | null = purchase.appUserId ?? null;
  let accountEmail: string | null = purchase.buyerEmail ?? extractBuyerEmail(order);
  if (!targetUserId && accountEmail) {
    // Bought without being signed in: match the address they paid with to an existing
    // account. User records are invite-only and cannot be created here.
    const users = await db.entities.User.filter({ email: accountEmail });
    targetUserId = users?.[0]?.id ?? null;
    if (!targetUserId) {
      console.error("payments-webhook: paid purchase has no matching account", {
        purchaseId: purchase.id,
        buyerEmail: accountEmail,
      });
    }
  }
  if (targetUserId) {
    // The account's own email is authoritative for the entitlements: the buyer can edit the
    // address on the payment page, and that must never move access onto another account.
    try {
      const owner = await db.entities.User.get(targetUserId);
      if (owner?.email) accountEmail = String(owner.email);
    } catch (err) {
      console.error("payments-webhook: account email read failed", err);
    }
  }

  // A gift is paid for by the buyer but read by the recipient, so it never rides
  // on the buyer's own purchase row. Nothing is unlocked until the order is
  // confirmed as paid at exactly the amount and currency this app asked for.
  let giftToNotify: any = null;
  if (parsedKey.startsWith("gift:")) {
    const giftId = parsedKey.slice(5);
    const gift = await db.entities.GiftOrder.get(giftId).catch(() => null);
    if (!gift) {
      console.error("payments-webhook: paid gift has no record", { purchaseId: purchase.id, giftId });
      return new Response("Gift not found", { status: 500 });
    }
    if (!paymentConfirmed(order, purchase)) {
      console.error("payments-webhook: gift order is not confirmed as paid", {
        purchaseId: purchase.id,
        orderId,
        status: order?.status,
        paymentStatus: order?.paymentStatus,
      });
      return new Response("Payment not confirmed yet", { status: 500 });
    }
    const granted = await grantGiftAccess(db, gift, purchase);
    // The email only ever goes out for a gift whose send date has arrived; a
    // future date is left to the daily gift run.
    const due =
      granted.status === "paid" &&
      String(granted.sendDate || "") &&
      String(granted.sendDate) <= todayIso();
    giftToNotify = due ? granted : null;
    console.log("payments-webhook: gift paid and unlocked", {
      purchaseId: purchase.id,
      giftId,
      recipientHasAccount: !!granted.recipientUserId,
      emailedNow: !!giftToNotify,
    });
  }

  if (!isSubscription) {
    console.log("payments-webhook: one-off purchase paid", {
      purchaseId: purchase.id,
      productId: parsedKey,
    });
    // A book collection has no file: paying unlocks its stories in the reader, so the
    // grant here is one active BookEntitlement per story. Throws on failure, which makes
    // the handler answer 500 and Wix retry — the grant itself is idempotent per purchase.
    if (
      targetUserId &&
      !parsedKey.startsWith("book:") &&
      !parsedKey.startsWith("plan:") &&
      !parsedKey.startsWith("gift:")
    ) {
      const product = await db.entities.DigitalProduct.get(parsedKey).catch(() => null);
      if (product && product.series_slug) {
        const granted = await grantBundleEntitlements(db, product, purchase, targetUserId);
        console.log("payments-webhook: bundle unlocked stories", {
          purchaseId: purchase.id,
          productId: parsedKey,
          granted,
        });
      }
    }
  }

  if (isSubscription && targetUserId) {
    const alreadyLinked = subscriptionId
      ? await db.entities.UserSubscription.filter({ subscriptionId })
      : [];
    if (!alreadyLinked || alreadyLinked.length === 0) {
      const mine = await db.entities.UserSubscription.filter({ userId: targetUserId });
      const open = (mine ?? []).find((s: any) => s.status === "active");
      if (open) {
        await db.entities.UserSubscription.update(open.id, {
          planName,
          subscriptionId: subscriptionId ?? open.subscriptionId ?? null,
        });
      } else {
        await db.entities.UserSubscription.create({
          userId: targetUserId,
          planName,
          status: "active",
          startedDate: new Date().toISOString(),
          currentPeriodEnd: null,
          subscriptionId: subscriptionId ?? null,
        });
      }
      console.log("payments-webhook: granted All Access", {
        purchaseId: purchase.id,
        userId: targetUserId,
        planName,
      });
    }
  }

  if (isSubscription && accountEmail) {
    // The club membership the read-along unlocks from. The key is Base44's own and only a
    // convenience for anyone who wants one; the membership itself is the entitlement.
    const members = await db.entities.ClubMember.filter({ user_email: accountEmail });
    const existing = (members ?? [])[0];
    const payload = {
      user_email: accountEmail,
      license_key:
        existing?.license_key ||
        `ALC-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`,
      plan: planName,
      status: "active",
      last_checked: new Date().toISOString(),
    };
    if (existing) {
      await db.entities.ClubMember.update(existing.id, payload);
    } else {
      await db.entities.ClubMember.create(payload);
    }
    console.log("payments-webhook: club membership active", {
      purchaseId: purchase.id,
      member: accountEmail,
      plan: planName,
    });
  }
  // ===== END APP-SPECIFIC =====

  // Mark paid LAST, so "paid" always implies the grant above completed. The idempotency
  // check at the top short-circuits on this status, so it must only be set after fulfillment.
  // subscriptionId is stored here so SUBSCRIPTION_CANCELED/EXPIRED can resolve this purchase.
  await db.entities.Base44Purchase.update(purchase.id, {
    status: "paid",
    orderId: orderId ?? purchase.orderId ?? null,
    subscriptionId: subscriptionId ?? purchase.subscriptionId ?? null,
    // Persist the buyer email (backfilled from the Wix order for anonymous buyers) so the record
    // always shows who paid, even when create-checkout had no signed-in user.
    buyerEmail: buyerEmail ?? purchase.buyerEmail ?? null,
    paidAt: new Date().toISOString(),
  });

  // ===== APP-SPECIFIC: the gift email =====
  // Sent only now, after the purchase row says paid, so the email can never
  // promise a book that has not been unlocked. A failure is written on the gift
  // and retried by the daily gift run, never silently dropped.
  if (giftToNotify) {
    const outcome = await sendGiftEmail(db, giftToNotify).catch((err) => {
      console.error("payments-webhook: gift email failed", err);
      return { sent: false, reason: "send failed" };
    });
    console.log("payments-webhook: gift email", { giftId: giftToNotify.id, sent: outcome.sent });
  }
  // ===== END APP-SPECIFIC =====

  console.log("payments-webhook: fulfilled purchase", { purchaseId: purchase.id, checkoutId, orderId });
  return new Response("OK", { status: 200 });
}

async function handleSubscriptionEnded(db: any, eventData: any): Promise<Response> {
  // Canceled = ended early; Expired = ran all billing cycles. Both revoke access.
  // Mirrors the order path (actionEvent.body.<entity> first); keep the flat fallbacks since
  // the subscription contract webhook body isn't as tightly documented as order_approved.
  const contract =
    eventData?.actionEvent?.body?.subscriptionContract ??
    eventData?.subscriptionContract ??
    eventData?.entity ??
    null;
  const subscriptionId: string | undefined = contract?.id;

  if (!subscriptionId) {
    console.error("payments-webhook: subscription event missing contract id");
    return new Response("OK", { status: 200 });
  }

  const matches = await db.entities.Base44Purchase.filter({ subscriptionId });
  const purchase = matches?.[0];
  if (!purchase) {
    // The subscriptionId is written on the Purchase by the ORDER_APPROVED handler. If a
    // cancel/expire arrives before (or racing) that approval, no Purchase matches yet —
    // return 500 so Wix retries until the approval has linked it, instead of losing the
    // revoke by acking a not-yet-linkable event.
    console.warn("payments-webhook: no Purchase for subscription yet, asking Wix to retry", { subscriptionId });
    return new Response("Purchase not linkable yet", { status: 500 });
  }

  if (purchase.status === "canceled") {
    return new Response("OK", { status: 200 }); // Idempotent.
  }

  // ===== APP-SPECIFIC =====
  // Revoke All Access: switch off the subscription row the access check reads, so the reader
  // locks again. Runs before the purchase is marked canceled, and is idempotent — repeating
  // the event just re-sets the same status.
  const subs = await db.entities.UserSubscription.filter({ subscriptionId });
  for (const sub of subs ?? []) {
    if (sub.status !== "expired") {
      await db.entities.UserSubscription.update(sub.id, { status: "expired" });
    }
  }
  console.log("payments-webhook: revoked All Access", {
    purchaseId: purchase.id,
    subscriptionId,
    subscriptions: (subs ?? []).length,
  });
  // ===== END APP-SPECIFIC =====

  // Mark canceled LAST, so "canceled" always implies access was actually revoked.
  await db.entities.Base44Purchase.update(purchase.id, {
    status: "canceled",
    canceledAt: new Date().toISOString(),
  });

  console.log("payments-webhook: revoked subscription", { purchaseId: purchase.id, subscriptionId });
  return new Response("OK", { status: 200 });
}