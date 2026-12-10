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
import { resolveBundleBooks } from "../../shared/bundleUnlocks.ts";
import { bookDigitalPriceUsd } from "../../shared/bookPrice.ts";
import { signPrivateFileRef } from "../../shared/r2Storage.ts";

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
// is never shown one price and charged another. The retired `price` field is no longer
// read. Never trust a price sent by the client.
function downloadPrice(record: any): number {
  const display = Number(record?.price_usd);
  return Number.isFinite(display) && display > 0 ? display : 0;
}

// One line of a basket, checked and priced by exactly the rules a single-item
// checkout uses: the record is the only source of the title and the amount, so a
// tampered basket can neither change a price nor sell an unpublished item.
async function resolveBookLine(base44: any, bookId: string) {
  const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
  const configured = bookDigitalPriceUsd(book);
  if (!book || !book.isPublished || book.isFree || book.readAlongEnabled === false) {
    console.error("create-checkout: basket book is not sellable", { bookId });
    return { error: "This book isn't available to buy", status: 400 };
  }
  if (!(configured >= 0.5)) {
    console.error("create-checkout: basket book has no price", { bookId });
    return { error: "This book has no price set yet", status: 400 };
  }
  return { name: String(book.title || "Book"), price: configured, currency: "USD" };
}

async function resolveDownloadLine(base44: any, productId: string) {
  const record = await base44.asServiceRole.entities.DigitalProduct.get(productId).catch(() => null);
  if (!record || !record.isPublished || record.isFree || !(downloadPrice(record) > 0)) {
    return { error: "Unknown product", status: 400 };
  }
  // Never charge for a download this app cannot hand over: a public file, a file
  // it can sign, or a collection that unlocks real stories.
  const publicUrl = String(record.downloadUrl || "").trim();
  const fileUri = String(record.file_uri || "").trim();
  let deliverable = !!publicUrl;
  if (!deliverable && fileUri) {
    const signed = await signPrivateFileRef(base44.asServiceRole, fileUri, 60).catch(() => null);
    deliverable = !!signed;
  }
  if (!deliverable && record.series_slug) {
    const unlocked = await resolveBundleBooks(base44.asServiceRole, record).catch(() => []);
    deliverable = unlocked.length > 0;
  }
  if (!deliverable) {
    console.error("create-checkout: basket download is not deliverable", { productId });
    return { error: "This download isn't ready yet — please try again later", status: 409 };
  }
  return {
    name: String(record.title || "Digital download"),
    price: downloadPrice(record),
    currency: String(record.currency || "USD").toUpperCase(),
  };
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
    // record identifier: `productId` (a DigitalProduct id, or a legacy All Access plan key),
    // `bookId` (a Book id) or `planId` + `term` (a Plans record). Every title and price is read
    // here from that record, so a tampered body can never change what is charged.
    //
    // Base44 Payments is the store's ONLY checkout, so all three kinds of purchase run through
    // this one function. The `productId` stored below is the purchase key the rest of the app
    // keys on:
    //   <DigitalProduct id>       one paid download (getDigitalDownloadUrl reads this exact id)
    //   book:<Book id>            one book's eBook + Read-Along
    //   plan:<Plans id>:<term>       a membership subscription in dollars
    //   plan:<Plans id>:<term>:inr  the same term charged from its rupee field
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

    // Legacy All Access plan keys. Nothing new is sold this way — the Shop's plans are sold from
    // their own Plans records below — but they are kept so a checkout already in flight resolves.
    const PLAN_KEYS: Record<string, { cycle: "MONTH" | "YEAR"; settingField?: string; planTier?: string; fallback: number; label: string }> = {
      all_access_monthly: { cycle: "MONTH", settingField: "subscriptionPrice", fallback: 24.99, label: "monthly" },
      all_access_annual: { cycle: "YEAR", settingField: "subscriptionAnnualPrice", fallback: 200, label: "annual" },
      family_club_monthly: { cycle: "MONTH", planTier: "family_club", fallback: 24.99, label: "monthly" },
    };
    // The club's own Plans records: one billing shape and one price field per term.
    const TERM_BILLING: Record<string, { cycle: "MONTH" | "YEAR"; interval?: number; field: string; label: string }> = {
      monthly: { cycle: "MONTH", field: "monthly_usd", label: "monthly" },
      six_month: { cycle: "MONTH", interval: 6, field: "six_month_usd", label: "six-monthly" },
      yearly: { cycle: "YEAR", field: "yearly_usd", label: "yearly" },
    };

    // A request that names `items` is a basket, even an empty one: it must never
    // fall through to the default plan below and start a subscription.
    const hasBasket = Array.isArray(body.items);
    const basketItems: any[] = hasBasket ? body.items : [];
    let productId = String(
      body.productId ?? (body.bookId || body.planId || hasBasket ? "" : "all_access_monthly")
    );
    const plan = PLAN_KEYS[productId];
    let planName = "All Access Books";
    let unitPrice = plan ? plan.fallback : 0;
    let currency = "USD";
    let subscription: {
      cycle: "MONTH" | "YEAR";
      interval?: number;
      label: string;
      trialDays?: number;
    } | null = plan
      ? { cycle: plan.cycle, label: plan.label }
      : null;

    // A basket: several records paid for in one session. Each line is resolved and
    // priced here exactly as a single-item checkout prices it, so the buyer is
    // charged the same amount either way. The client sends ids and quantities only.
    let cartItems: Array<{ name: string; quantity: number; price: string }> | null = null;
    let purchaseItems: Array<Record<string, unknown>> | null = null;
    if (!plan && hasBasket) {
      const seen = new Set<string>();
      const lines: Array<{ name: string; quantity: number; price: string }> = [];
      const stored: Array<Record<string, unknown>> = [];
      let basketTotal = 0;
      for (const raw of basketItems.slice(0, 20)) {
        const kind = String((raw as any)?.kind || "");
        const id = String((raw as any)?.id || "").trim();
        const quantity = Math.min(9, Math.max(1, Math.floor(Number((raw as any)?.quantity) || 1)));
        if (!id || (kind !== "book" && kind !== "product")) {
          console.error("create-checkout: unknown basket line", { kind, id });
          return new Response(JSON.stringify({ error: "One item in your basket can't be bought" }), { status: 400 });
        }
        const key = `${kind}:${id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const resolved: any =
          kind === "book"
            ? await resolveBookLine(base44, id)
            : await resolveDownloadLine(base44, id);
        if (resolved.error) {
          return new Response(JSON.stringify({ error: resolved.error }), { status: resolved.status || 400 });
        }
        const linePrice = Number(resolved.price) || 0;
        if (!(linePrice > 0)) {
          return new Response(JSON.stringify({ error: "One item in your basket has no price" }), { status: 400 });
        }
        // One session is charged in one currency: everything sold here is priced in
        // dollars, and a record in another currency is bought on its own.
        if (String(resolved.currency || "USD").toUpperCase() !== "USD") {
          console.error("create-checkout: basket line in another currency", { kind, id, currency: resolved.currency });
          return new Response(
            JSON.stringify({ error: "These items can't be bought together — please buy them one at a time" }),
            { status: 400 }
          );
        }
        basketTotal += linePrice * quantity;
        lines.push({ name: String(resolved.name), quantity, price: linePrice.toFixed(2) });
        stored.push({
          kind,
          id,
          title: String(resolved.name),
          quantity,
          amount: (linePrice * quantity).toFixed(2),
        });
      }
      if (!lines.length) {
        return new Response(JSON.stringify({ error: "Your basket is empty" }), { status: 400 });
      }
      if (!(basketTotal >= 0.5)) {
        return new Response(JSON.stringify({ error: "Amount must be at least 0.50" }), { status: 400 });
      }
      cartItems = lines;
      purchaseItems = stored;
      // The key both the return leg and the webhook use: the lines themselves.
      productId = `basket:${stored
        .map((line) => `${String(line.kind)}:${String(line.id)}*${String(line.quantity)}`)
        .join(",")}`;
      planName = stored.length === 1 ? String(stored[0].title) : `Your basket (${stored.length} items)`;
      unitPrice = basketTotal;
      subscription = null;
    } else if (!plan && body.bookId) {
      // (a) A Book: title and price come from the book's own record. The read-along IS the
      // deliverable, so a free, unpublished or read-along-disabled book is not sold here.
      const bookId = String(body.bookId);
      const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
      // Charged at the price the book's card displays — the book record's own
      // `price`, which every surface on the site quotes.
      const configured = bookDigitalPriceUsd(book);
      if (!book || !book.isPublished || book.isFree || book.readAlongEnabled === false) {
        console.error("create-checkout: book is not sellable", { bookId });
        return new Response(JSON.stringify({ error: "This book isn't available to buy" }), { status: 400 });
      }
      if (!(configured >= 0.5)) {
        console.error("create-checkout: book has no price", { bookId });
        return new Response(JSON.stringify({ error: "This book has no price set yet" }), { status: 400 });
      }
      productId = `book:${bookId}`;
      planName = String(book.title || "Book");
      unitPrice = configured;
      subscription = null;
    } else if (!plan && body.planId) {
      // (b) A club plan: every term's price lives on that plan's own Plans record — the same
      // record the Shop's pricing cards display.
      const planId = String(body.planId);
      const term = TERM_BILLING[String(body.term)] ? String(body.term) : "monthly";
      const billing = TERM_BILLING[term];
      const record = await base44.asServiceRole.entities.Plans.get(planId).catch(() => null);
      const wantsInr = String(body.currency || "").toUpperCase() === "INR";
      const inrField = term === "yearly" ? "yearly_inr" : term === "monthly" ? "monthly_inr" : "";
      const inrPrice = inrField ? Number(record?.[inrField]) : NaN;
      const configured = wantsInr ? inrPrice : Number(record?.[billing.field]);
      // A link marked currency=INR is charged in rupees only when that term has
      // its own rupee amount. There is no conversion from the dollar price.
      if (!record || record.is_active === false || !Number.isFinite(configured) || configured <= 0) {
        console.error("create-checkout: plan has no price for this term", { planId, term, currency: wantsInr ? "INR" : "USD" });
        return new Response(
          JSON.stringify({
            error: wantsInr ? "This plan has no rupee price set" : "This plan isn't available right now",
          }),
          { status: 400 }
        );
      }
      productId = wantsInr ? `plan:${planId}:${term}:inr` : `plan:${planId}:${term}`;
      planName = String(record.name || "Membership");
      unitPrice = configured;
      if (wantsInr) currency = "INR";
      // The plan's own trial length drives the subscription's free-trial period. The card is
      // collected at checkout and the first charge happens when the trial ends; the recurring
      // price above is what Wix charges from then on.
      const trialDays = Math.max(0, Math.floor(Number(record.trial_days) || 0));
      subscription = {
        cycle: billing.cycle,
        interval: billing.interval,
        label: billing.label,
        ...(trialDays > 0 ? { trialDays } : {}),
      };
    } else if (!plan) {
      // (c) A ONE-OFF digital download: the client sends the DigitalProduct record id, and the
      // title and price are read from that record. A tampered body can therefore neither change
      // the amount nor sell an unpublished or free item.
      let download: Record<string, unknown> | null = null;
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
            // Signed with the same helper the buyer's own download link uses, so an
            // eBook kept in the app's R2 storage is checked exactly as it will be
            // served (older app-private files keep working through the same call).
            const signed = await signPrivateFileRef(base44.asServiceRole, fileUri, 60).catch(() => null);
            deliverable = !!signed;
            if (!deliverable) {
              console.error("create-checkout: download file could not be read", { productId });
            }
          }
          // A book collection sells READER ACCESS instead of a file: it is sellable when
          // it actually unlocks at least one published story, so a bundle that points at
          // an empty volume can never be charged for.
          if (!deliverable && record.series_slug) {
            const unlocked = await resolveBundleBooks(base44.asServiceRole, record).catch(() => []);
            deliverable = unlocked.length > 0;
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
      planName = String(download.title || "Digital download");
      currency = String(download.currency || "USD").toUpperCase();
      unitPrice = downloadPrice(download);
    }

    // Legacy All Access pricing, kept only for the legacy plan keys: the amounts live in
    // SiteSetting, the same source the founding note quotes.
    const FOUNDING_PRICE_FIELDS: Record<string, string> = {
      all_access_monthly: "foundingPriceAllAccess",
      family_club_monthly: "foundingPriceFamilyClub",
    };
    let foundingRate = false;
    let foundingLimit = 0;
    if (plan) {
      let setting: Record<string, unknown> | null = null;
      try {
        const rows = await base44.asServiceRole.entities.SiteSetting.list();
        setting = (rows && rows[0]) || null;
      } catch (err) {
        console.error("create-checkout: SiteSetting read failed, using default prices", err);
      }
      if (plan.settingField) {
        planName = (setting?.subscriptionPlanName as string) || planName;
        const configured = Number(setting?.[plan.settingField]);
        if (Number.isFinite(configured) && configured > 0) unitPrice = configured;
      } else {
        // Family Plus: the plan record is the source of truth for its own price.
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
      foundingLimit = Number(setting?.foundingPriceLimit) || 0;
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
    }

    // A plan is a fixed entitlement, so quantity is always 1 — never taken from the body.
    const quantity = 1;
    const productName = subscription
      ? foundingRate
        ? `${planName} (founding rate, ${subscription.label})`
        : `${planName} (${subscription.label})`
      : planName;
    const price = unitPrice.toFixed(2);
    // Recurring items: Wix creates the subscription contract, auto-renewing until the buyer
    // cancels. A book or a download is charged once (no subscriptionInfo).
    const subscriptionInfo = subscription
      ? {
          subscriptionSettings: {
            frequency: subscription.cycle,
            ...(subscription.interval ? { interval: subscription.interval } : {}),
            // A plan with trial_days starts with a card-required free trial: Base44 Payments
            // collects the card now and charges the first payment when the trial ends.
            ...(subscription.trialDays
              ? { freeTrialPeriod: { frequency: "DAY", interval: subscription.trialDays } }
              : {}),
          },
          title: productName,
          description: subscription.trialDays
            ? `${planName}: ${subscription.trialDays}-day free trial, then billed ${subscription.label}`
            : foundingRate
              ? `Founding rate for our first ${foundingLimit} subscribers, billed ${subscription.label}`
              : `${planName}, billed ${subscription.label}`,
        }
      : null;
    // Every buyer comes back to the app's own checkout page, which confirms the purchase and
    // offers what was bought. The purchase key travels with them so that page can find the row
    // written below (Wix has no metadata field to carry it).
    const forParam = encodeURIComponent(productId);
    const thankYouPath = `/Checkout?status=success&for=${forParam}`;
    const postFlowPath = `/Checkout?status=cancelled&for=${forParam}`;
    // ===== END APP-SPECIFIC =====

    const total = parseFloat(price) * quantity;
    if (!(total >= 0.5)) {
      // Wix rejects charges under 0.50 in the charged currency (major units, not cents).
      return new Response(JSON.stringify({ error: "Amount must be at least 0.50" }), { status: 400 });
    }

    const constructBody = {
      cart: {
        // A basket hands over its own lines (each with its own quantity and price);
        // everything else is the single item priced above.
        items: cartItems ?? [
          { name: productName, quantity, price, ...(subscriptionInfo ? { subscriptionInfo } : {}) },
        ],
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

    // A basket keeps its own lines on a record of its own, keyed by the same checkout
    // session id, so the webhook can grant each line without trusting the browser.
    if (purchaseItems) {
      await base44.asServiceRole.entities.BasketPurchase.create({
        checkoutSessionId,
        status: "pending",
        appUserId: appUser?.id ?? null,
        buyerEmail: appUser?.email ?? null,
        items: purchaseItems,
        amount: total.toFixed(2),
        currency,
      });
    }

    return new Response(JSON.stringify({ redirectUrl }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("create-checkout: unhandled error", err);
    return new Response(JSON.stringify({ error: "Internal error" }), { status: 500 });
  }
});