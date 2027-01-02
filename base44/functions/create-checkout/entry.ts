// Base44 Payments checkout starter — base44/functions/create-checkout/entry.ts
//
// Provided by the platform. Do NOT rewrite the plumbing (session construct + persisting the
// join key + return-URL resolution). Edit only the region marked `// ===== APP-SPECIFIC =====`
// to resolve — SERVER-SIDE — what the buyer is purchasing and its price.
//
// PUBLIC for one-off purchases: a buyer does NOT need to be logged in to buy a download or a book.
// Backend function routes are callable anonymously, and storefront buyers often have no account.
// If a buyer IS signed in we record their app-user id as the fulfillment target; otherwise the
// webhook matches the Wix email to an account.
// A MEMBERSHIP plan (and a top-up) is different: it is granted to an account, so it requires a
// signed-in buyer and answers 401 { code: "sign_in_required" } otherwise.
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
import { capAccountFor, subscriberPlan } from "../../shared/readCap.ts";
import { activeTopUp, monthKey, monthName, topUpPurchaseKey } from "../../shared/bookCap.js";
import { hasBuyerIntent } from "../../shared/checkoutIntent.js";
import { storyReaderReady } from "../../shared/bookReaderReady.ts";
import { isHiddenFromNewCustomers } from "../../shared/publicPlans.js";
import { coloringBookOpens, isColoringAccessBook } from "../../shared/coloringAccess.js";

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
    if (!hasBuyerIntent(body)) {
      return new Response(
        JSON.stringify({ error: "Press the pay button to start checkout." }),
        { status: 400 }
      );
    }

    // ===== APP-SPECIFIC =====
    // Resolve what is being bought AND its price SERVER-SIDE. NEVER trust a price sent by the
    // client — a buyer can tamper the request body and pay any amount. The client sends only a
    // record identifier: `productId` (a DigitalProduct id),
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
    //   topup:<Plans id>:<YYYY-MM>  a one-time rest-of-the-month top-up priced from that plan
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

    // The club's own Plans records: one billing shape and one price field per term.
    const TERM_BILLING: Record<string, { cycle: "MONTH" | "YEAR"; interval?: number; field: string; label: string }> = {
      monthly: { cycle: "MONTH", field: "monthly_usd", label: "monthly" },
      six_month: { cycle: "MONTH", interval: 6, field: "six_month_usd", label: "six-monthly" },
      yearly: { cycle: "YEAR", field: "yearly_usd", label: "yearly" },
    };

    let productId = String(body.productId ?? "");
    let planName = "";
    let unitPrice = 0;
    let currency = "USD";
    let subscription: {
      cycle: "MONTH" | "YEAR";
      interval?: number;
      label: string;
      trialDays?: number;
    } | null = null;

    if (body.topupPlanId) {
      // (d) A one-time rest-of-the-month top-up for a member whose plan has reached its
      // monthly book cap: unlimited books for the whole account until the month ends, with
      // their own subscription unchanged. Sold only when the member's plan offers it
      // (offers_month_topup) and names this plan as its upgrade; the price is this plan
      // record's own month_topup_usd. It needs the member's account, so a signed-out
      // buyer is turned back rather than charged for a grant that could not land.
      if (!appUser?.id) {
        return new Response(JSON.stringify({ error: "Sign in to top up your plan" }), { status: 400 });
      }
      const db = base44.asServiceRole;
      const memberPlan = await subscriberPlan(db, appUser);
      const target = await db.entities.Plans.get(String(body.topupPlanId)).catch(() => null);
      const topUpPrice = Number(target?.month_topup_usd);
      if (
        !memberPlan ||
        memberPlan.offers_month_topup !== true ||
        String(memberPlan.upgrade_to_plan || "") !== String(target?.id || "") ||
        !target ||
        target.is_active === false ||
        !Number.isFinite(topUpPrice) ||
        topUpPrice <= 0
      ) {
        console.error("create-checkout: top-up not offered", { topupPlanId: body.topupPlanId });
        return new Response(JSON.stringify({ error: "This top-up isn't available on your plan" }), { status: 400 });
      }
      const month = monthKey();
      const account = capAccountFor(appUser, memberPlan);
      const existing = await db.entities.BookCapTopUp.filter({ account_key: account.key, month }).catch(() => []);
      if (activeTopUp(existing, month)) {
        return new Response(
          JSON.stringify({ error: `You already have unlimited books until the end of ${monthName(month)}` }),
          { status: 409 }
        );
      }
      productId = topUpPurchaseKey(target.id, month);
      planName = `${String(target.name || "Unlimited")} for the rest of ${monthName(month)}`;
      unitPrice = topUpPrice;
      subscription = null;
    } else if (body.bookId) {
      // (a) A Book: title and price come from the book's own record. For a story
      // the read-along IS the deliverable, so a free, unpublished or
      // read-along-disabled story is not sold here. A coloring book is a PDF
      // printable: the reader switch does not apply.
      const bookId = String(body.bookId);
      const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
      // Charged at the price the book's card displays — the book record's own
      // `price`, which every surface on the site quotes.
      const configured = bookDigitalPriceUsd(book);
      const coloring = isColoringAccessBook(book);
      const pages = book
        ? await base44.asServiceRole.entities.BookPage.filter({ bookId }, null, 1).catch(() => [])
        : [];
      const pageRows = Array.isArray(pages) ? pages : pages?.items || [];
      const opens = coloring
        ? coloringBookOpens(book)
        : !!book &&
          book.isPublished &&
          book.coming_soon !== true &&
          book.readAlongEnabled !== false &&
          (pageRows.length > 0 || book.hasReadForMe === true || String(book.readAlongUrl || "").trim() !== "");
      if (
        !book ||
        !book.isPublished ||
        book.isFree ||
        (!coloring && book.readAlongEnabled === false) ||
        !opens
      ) {
        console.error("create-checkout: book is not sellable", { bookId });
        return new Response(JSON.stringify({ error: "This book isn't available to buy" }), { status: 400 });
      }
      if (!(configured >= 0.5)) {
        console.error("create-checkout: book has no price", { bookId });
        return new Response(JSON.stringify({ error: "This book has no price set yet" }), { status: 400 });
      }
      // A story with no reader pages cannot be opened after purchase, so it is
      // not sold. Coloring and activity books are printables and stay sellable.
      if (!(await storyReaderReady(base44, book))) {
        console.error("create-checkout: book reader is not ready", { bookId });
        return new Response(JSON.stringify({ error: "This book is not ready to open yet" }), { status: 400 });
      }
      productId = `book:${bookId}`;
      planName = String(book.title || "Book");
      unitPrice = configured;
      subscription = null;
    } else if (body.planId) {
      // (b) A club plan: every term's price lives on that plan's own Plans record — the same
      // record the Shop's pricing cards display.
      //
      // A membership is granted to an ACCOUNT, so the buyer must be signed in before a Wix
      // session or a pending row exists. Without this, someone could pay while signed out
      // with an email that matches no account and be left with a charge and no access.
      // Downloads and single books stay open to signed-out buyers: the paid row alone
      // unlocks them, matched by email when the buyer signs in.
      if (!appUser?.id) {
        return new Response(
          JSON.stringify({ error: "Please sign in or create an account to start a membership.", code: "sign_in_required" }),
          { status: 401 }
        );
      }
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
      // Premium and Unlimited stay in place for people who already pay. A new
      // checkout for either plan is refused. Existing subscriptions are not cancelled.
      if (record && isHiddenFromNewCustomers(record)) {
        return new Response(JSON.stringify({ error: "This plan isn't available right now" }), { status: 400 });
      }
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
    } else {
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

    // A plan is a fixed entitlement, so quantity is always 1 — never taken from the body.
    const quantity = 1;
    const productName = subscription ? `${planName} (${subscription.label})` : planName;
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