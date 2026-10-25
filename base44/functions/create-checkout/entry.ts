// Base44 Payments checkout starter — base44/functions/create-checkout/entry.ts
//
// Provided by the platform. Do NOT rewrite the plumbing (session construct + persisting the
// join key + return-URL resolution). Edit only the region marked `// ===== APP-SPECIFIC =====`
// to resolve — SERVER-SIDE — what the buyer is purchasing and its price.
//
// PUBLIC by default: a buyer does NOT need to be logged in to check out. Backend function routes
// are callable anonymously, and storefront buyers often have no account — requiring login here is
// what blocks real purchases. If a buyer IS signed in we record their app-user id as the
// fulfillment target; otherwise the webhook grants by the buyer's email. Never 401 here.
//
// CRITICAL: Wix's checkout has NO custom-metadata field, so the returned `checkoutSession.id` is
// the ONLY thing that ties this payment back to this purchase. We persist it on a pending
// Base44Purchase BEFORE redirecting; the webhook resolves the purchase by that same id
// (order.checkoutId === checkoutSession.id). Skipping this write makes fulfillment impossible.

import { createClientFromRequest } from "npm:@base44/sdk";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";

const CONSTRUCT_URL = "https://www.wixapis.com/payments/platform/v1/checkout-sessions/construct";

// The app's public base URL for the buyer's return links. Use the platform-injected
// `X-Base44-App-Url` header (server-set from app state — correct behind custom domains), then the
// server-owned `WIX_CHECKOUT_APP_URL` secret. We do NOT fall back to the request `Origin`: it's
// caller-controlled, so a spoofed Origin would make Wix send the paid buyer to an attacker page
// (open redirect). Both sources above are always present for a connected payments app.
function resolveAppUrl(req: Request): string {
  return (
    req.headers.get("x-base44-app-url") ||
    Deno.env.get("WIX_CHECKOUT_APP_URL") ||
    ""
  );
}

// The amount to charge for a one-off digital download. It must be the SAME figure the site
// displays: the catalogue's price chip, sort and savings badge all read `price_usd`, so a buyer
// is never shown one price and charged another. `price` is the older field, honoured only when
// `price_usd` is empty. Never trust a price sent by the client.
function downloadPrice(record: any): number {
  const display = Number(record?.price_usd);
  if (Number.isFinite(display) && display > 0) return display;
  return Number(record?.price) || 0;
}

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
    }
    // Read per request, never at module scope: disconnecting payments blanks these, and a warm
    // isolate that captured them at startup would keep charging with the old credentials.
    const WIX_API_KEY = Deno.env.get("WIX_CHECKOUT_API_KEY");
    const WIX_SITE_ID = Deno.env.get("WIX_CHECKOUT_SITE_ID");
    if (!WIX_API_KEY || !WIX_SITE_ID) {
      console.error("create-checkout: Wix payment config not set");
      return new Response(JSON.stringify({ error: "Payments not configured" }), { status: 500 });
    }

    const appUrl = resolveAppUrl(req);
    if (!appUrl) {
      // Fail closed: with no server-owned app URL (both the X-Base44-App-Url header AND the
      // WIX_CHECKOUT_APP_URL secret are absent — e.g. a slug-less or partially-wired app) we'd build
      // relative return links like `/ThankYou` and strand the paid buyer. Never fall back to the
      // caller-controlled Origin (open redirect). Reconnecting payments repopulates the secret.
      console.error("create-checkout: no app URL (X-Base44-App-Url header and WIX_CHECKOUT_APP_URL both empty)");
      return new Response(JSON.stringify({ error: "Payments not configured" }), { status: 500 });
    }
    const base44 = createClientFromRequest(req);

    // Capture the buyer's app-user id IF signed in — but never REQUIRE it. This is the
    // fulfillment target the webhook grants to; when absent (anonymous buyer) the webhook grants
    // by the email the buyer enters on Wix's checkout page.
    let appUser = null;
    try {
      appUser = await base44.auth.me();
    } catch (_) {
      appUser = null;
    }

    const body = await req.json().catch(() => ({}));

    // ===== APP-SPECIFIC =====
    // Resolve what is being bought AND its price SERVER-SIDE. NEVER trust a price sent by the
    // client — a buyer can tamper the request body and pay any amount. The client sends only a
    // product identifier; look up the authoritative price here (a Product entity, a config map,
    // etc.). For a subscription, set `subscriptionInfo` (frequency/interval/billingCycles).
    // The All Access plans are priced SERVER-SIDE from SiteSetting (the same values the Shop
    // pricing cards display); Family Club is priced from its own SubscriptionPlan record. The
    // client sends only a plan key, so a tampered body can never change what is charged. Every
    // plan here is a recurring subscription.
    // Throttle per IP before any Wix call or record write. Starting a checkout creates a real
    // Wix session AND a pending purchase row, so an unthrottled endpoint can be scripted to
    // generate both without limit. The cap sits far above what one buyer needs, so nobody
    // shopping normally is ever turned away — and checkout stays open to anonymous buyers.
    const checkoutAllowed = await checkIpRateLimit(base44, req, {
      prefix: "checkout",
      windowMs: 60 * 60 * 1000,
      max: 30,
    });
    if (!checkoutAllowed) {
      console.error("create-checkout: rate limited");
      return new Response(
        JSON.stringify({ error: "Too many checkout attempts from here — please try again later." }),
        { status: 429 }
      );
    }

    const PLAN_KEYS: Record<string, { cycle: "MONTH" | "YEAR"; settingField?: string; planTier?: string; fallback: number; label: string }> = {
      all_access_monthly: { cycle: "MONTH", settingField: "subscriptionPrice", fallback: 24.99, label: "monthly" },
      all_access_annual: { cycle: "YEAR", settingField: "subscriptionAnnualPrice", fallback: 200, label: "annual" },
      family_club_monthly: { cycle: "MONTH", planTier: "family_club", fallback: 24.99, label: "monthly" },
    };
    const productId = String(body.productId ?? "all_access_monthly");
    const plan = PLAN_KEYS[productId];

    // A productId that is not a plan key is a ONE-OFF digital download: the client sends the
    // DigitalProduct record id, and the title and price are read from that record below. A
    // tampered body can therefore neither change the amount nor sell an unpublished or free item.
    let download: Record<string, unknown> | null = null;
    if (!plan) {
      try {
        const record = await base44.asServiceRole.entities.DigitalProduct.get(productId);
        if (record && record.isPublished && !record.isFree && downloadPrice(record) > 0) {
          // Never charge for a download this app cannot actually hand over: a public file is
          // fine, and a private one has to be signable by THIS app. A file left over from
          // another app's private storage fails here and the buyer keeps their money.
          const publicUrl = String(record.downloadUrl || "").trim();
          const fileUri = String(record.file_uri || "").trim();
          let deliverable = !!publicUrl;
          if (!deliverable && fileUri) {
            try {
              const probe = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
                file_uri: fileUri,
                expires_in: 60,
              });
              deliverable = !!(probe && probe.signed_url);
            } catch (err) {
              console.error("create-checkout: download file could not be read", {
                productId,
                err: String((err as Error)?.message || err),
              });
            }
          }
          if (!deliverable) {
            return new Response(
              JSON.stringify({ error: "This download isn't ready yet — please try again later" }),
              { status: 409 }
            );
          }
          download = record as Record<string, unknown>;
        }
      } catch (err) {
        console.error("create-checkout: digital product lookup failed", err);
      }
      if (!download) {
        // Fail closed on anything we don't sell, rather than falling back to a plan we do.
        return new Response(JSON.stringify({ error: "Unknown product" }), { status: 400 });
      }
    }

    // Founding pricing: the first `foundingPriceLimit` paid subscribers pay the founding rate
    // for their tier. Keyed by the plan each tier sells; the amounts and the cap live in
    // SiteSetting — the same source the Shop's founding note quotes.
    const FOUNDING_PRICE_FIELDS: Record<string, string> = {
      all_access_monthly: "foundingPriceAllAccess",
      family_club_monthly: "foundingPriceFamilyClub",
    };

    let setting: Record<string, unknown> | null = null;
    try {
      const rows = await base44.asServiceRole.entities.SiteSetting.list();
      setting = (rows && rows[0]) || null;
    } catch (err) {
      console.error("create-checkout: SiteSetting read failed, using default prices", err);
    }
    let planName = "All Access Books";
    let unitPrice = plan ? plan.fallback : downloadPrice(download);
    let currency = "USD";
    if (!plan && download) {
      // The download's own record is the source of truth for its title and price.
      planName = String(download.title || "Digital download");
      currency = String(download.currency || "USD").toUpperCase();
    } else if (plan.settingField) {
      planName = (setting?.subscriptionPlanName as string) || planName;
      const configured = Number(setting?.[plan.settingField]);
      if (Number.isFinite(configured) && configured > 0) unitPrice = configured;
    } else {
      // Family Club: the plan's own record is the source of truth (the same value the Shop
      // pricing card shows). Falls back to the map's price if the record can't be read.
      try {
        const planRows = await base44.asServiceRole.entities.SubscriptionPlan.filter({
          tier: plan.planTier,
          is_active: true,
        });
        const record = (planRows ?? [])[0];
        if (record) {
          const configured = Number(record.price_inr);
          if (Number.isFinite(configured) && configured > 0) unitPrice = configured;
          if (record.plan_name) planName = String(record.plan_name);
        }
      } catch (err) {
        console.error("create-checkout: plan record read failed, using default price", err);
      }
    }

    // Founding rate for the first N paid subscribers, counted from real paid subscription
    // purchases, so a slot can never be claimed twice or reset. If the count can't be read we
    // charge the standard price — never a discount we can't justify.
    const foundingField = FOUNDING_PRICE_FIELDS[productId];
    const foundingLimit = Number(setting?.foundingPriceLimit) || 0;
    let foundingRate = false;
    if (foundingField && foundingLimit > 0) {
      try {
        const paidSubscribers = await base44.asServiceRole.entities.Base44Purchase.count({
          status: "paid",
          productId: { $in: Object.keys(PLAN_KEYS) },
        });
        const foundingPrice = Number(setting?.[foundingField]);
        if (paidSubscribers < foundingLimit && Number.isFinite(foundingPrice) && foundingPrice > 0) {
          unitPrice = foundingPrice;
          foundingRate = true;
        }
      } catch (err) {
        console.error("create-checkout: founding price check failed, charging the standard price", err);
      }
    }

    // A plan is a fixed entitlement, so quantity is always 1 — never taken from the body.
    const quantity = 1;
    const productName = plan
      ? foundingRate
        ? `${planName} (founding rate, ${plan.label})`
        : `${planName} (${plan.label})`
      : planName;
    const price = unitPrice.toFixed(2);
    // Recurring item: Wix creates the subscription contract. Auto-renewal stays on
    // (autoRenewal/billingCycles omitted) until the buyer cancels.
    // A download is charged once: with no subscriptionInfo, Wix takes a single payment.
    const subscriptionInfo = plan
      ? {
          subscriptionSettings: { frequency: plan.cycle },
          title: productName,
          description: foundingRate
            ? `Founding rate for our first ${foundingLimit} subscribers, billed ${plan.label === "annual" ? "yearly" : "monthly"}`
            : `${planName}, billed ${plan.label === "annual" ? "yearly" : "monthly"}`,
        }
      : null;
    // Real, publicly reachable routes: /Browse reads ?subscribed=1 and shows the
    // "activating your subscription" state; a download buyer returns to the Shop, which
    // reads ?paid=1. Both are pages a browsing buyer comes back to.
    const thankYouPath = plan ? "/Browse?subscribed=1" : "/Shop?paid=1";
    const postFlowPath = "/Shop";
    // ===== END APP-SPECIFIC =====

    const total = parseFloat(price) * quantity;
    if (!(total >= 0.5)) {
      // Wix rejects charges under 0.50 in the charged currency (major units, not cents).
      return new Response(JSON.stringify({ error: "Amount must be at least 0.50" }), { status: 400 });
    }

    const constructBody = {
      cart: {
        items: [{ name: productName, quantity, price, ...(subscriptionInfo ? { subscriptionInfo } : {}) }],
        // Prefill the signed-in buyer's email if we have one; anonymous buyers enter it on Wix.
        ...(appUser?.email ? { customerInfo: { email: appUser.email } } : {}),
      },
      callbackUrls: {
        thankYouPageUrl: `${appUrl}${thankYouPath}`,
        postFlowUrl: `${appUrl}${postFlowPath}`,
      },
    };

    const wixRes = await fetch(CONSTRUCT_URL, {
      method: "POST",
      headers: {
        "Authorization": WIX_API_KEY,
        "wix-site-id": WIX_SITE_ID,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(constructBody),
    });

    if (!wixRes.ok) {
      const errText = await wixRes.text();
      console.error("create-checkout: Wix construct failed", { status: wixRes.status, errText });
      return new Response(JSON.stringify({ error: "Could not start checkout" }), { status: 502 });
    }

    const { checkoutSession } = await wixRes.json();
    const checkoutSessionId: string = checkoutSession?.id;
    const redirectUrl: string = checkoutSession?.redirectUrl;

    if (!checkoutSessionId || !redirectUrl) {
      console.error("create-checkout: missing checkoutSession id/redirectUrl", checkoutSession);
      return new Response(JSON.stringify({ error: "Could not start checkout" }), { status: 502 });
    }

    // PERSIST THE JOIN KEY (the whole point). Pending until the webhook flips it to "paid".
    // asServiceRole so the row is trustworthy — Base44Purchase RLS blocks client writes, so a buyer
    // can't forge a paid purchase. appUserId is the fulfillment target when known; null for an
    // anonymous buyer (the webhook then grants by buyerEmail).
    await base44.asServiceRole.entities.Base44Purchase.create({
      checkoutSessionId,
      status: "pending",
      appUserId: appUser?.id ?? null,
      buyerEmail: appUser?.email ?? null,
      // The server-resolved product key — the webhook grant reads this to decide what to unlock.
      productId,
      productName,
      // Persist the validated quantity so the webhook's grant can award the RIGHT count
      // (seats/credits/items) for a multi-unit purchase — the grant runs later from this row and has
      // no other authoritative count. (Fixed-entitlement plans keep quantity 1.)
      quantity,
      // Charged total (unit price × quantity), so the record matches what Wix charged.
      amount: total.toFixed(2),
      currency,
    });

    return new Response(JSON.stringify({ redirectUrl }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("create-checkout: unhandled error", err);
    return new Response(JSON.stringify({ error: "Internal error" }), { status: 500 });
  }
});