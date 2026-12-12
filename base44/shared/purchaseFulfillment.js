// Granting what a paid Base44Purchase unlocks, shared by payments-webhook (the moment Wix
// reports the payment) and the claim step (the moment a buyer who paid before they had an
// account signs in with the same email).
//
//  · A one-off purchase (a digital download, "book:<id>") needs nothing written: the paid
//    row IS the entitlement, and the access checks match it by account or by email.
//  · A bundle ("book collection" DigitalProduct), a top-up and a membership each write rows
//    for a specific account, so they cannot be granted until an account is known.
// Every step is idempotent, so a repeated delivery or a retry never doubles a grant.

import { grantBundleEntitlements } from "./bundleUnlocks.ts";
import { capAccountFor, subscriberPlan } from "./readCap.ts";
import { monthEndsAt, monthKey, parseTopUpPurchaseKey, planIdFromPurchaseKey } from "./bookCap.js";
import { rowsOf } from "./membershipLifecycle.js";

export const isPlanKey = (key) => String(key || "").startsWith("plan:");

// True when the purchase needs an account to be granted at all. A plain book or download
// does not: it is claimed by email when the buyer signs in, with nothing to write.
export async function requiresAccount(db, productId) {
  const key = String(productId || "");
  if (isPlanKey(key) || parseTopUpPurchaseKey(key)) return true;
  if (key.startsWith("book:")) return false;
  const product = await db.entities.DigitalProduct.get(key).catch(() => null);
  return !!(product && product.series_slug);
}

// The account a paid purchase belongs to: the signed-in buyer recorded at checkout, else the
// user whose email matches the one on the order. User records are invite-only and are never
// created here, so no match means the purchase waits for the buyer to sign in.
export async function resolveAccount(db, purchase, orderEmail) {
  let userId = purchase.appUserId ?? null;
  let email = purchase.buyerEmail ?? orderEmail ?? null;
  if (!userId && email) {
    const users = rowsOf(await db.entities.User.filter({ email }).catch(() => []));
    userId = users[0]?.id ?? null;
  }
  if (userId) {
    // The account's own email is authoritative: the buyer can edit the address on the
    // payment page, and that must never move access onto another account.
    try {
      const owner = await db.entities.User.get(userId);
      if (owner?.email) email = String(owner.email);
    } catch (err) {
      console.error("purchase fulfillment: account email read failed", err);
    }
  }
  return { userId, email };
}

export async function grantPurchase(db, purchase, { userId, email, subscriptionId = null, paidAt = null, now = Date.now() }) {
  const key = String(purchase.productId || "");
  const planName = String(purchase.productName || "Membership");

  if (!isPlanKey(key)) {
    const topUp = parseTopUpPurchaseKey(key);
    if (topUp) {
      if (!userId) throw new Error("top-up needs an account");
      const already = await db.entities.BookCapTopUp.filter({ purchase_id: purchase.id });
      if (!already || already.length === 0) {
        const owner = await db.entities.User.get(userId).catch(() => null);
        const member = { id: userId, email: owner?.email || email || "" };
        const account = capAccountFor(member, await subscriberPlan(db, member));
        const month = monthKey(paidAt || now);
        await db.entities.BookCapTopUp.create({
          account_key: account.key,
          owner_user_id: account.ownerUserId,
          month,
          unlimited_until: monthEndsAt(month),
          plan_id: topUp.planId,
          purchase_id: purchase.id,
          amount: purchase.amount ?? null,
          currency: purchase.currency ?? null,
        });
        console.log("purchase fulfillment: monthly cap topped up", { purchaseId: purchase.id, account: account.key, month });
      }
    } else if (userId && !key.startsWith("book:")) {
      const product = await db.entities.DigitalProduct.get(key).catch(() => null);
      if (product && product.series_slug) {
        const granted = await grantBundleEntitlements(db, product, purchase, userId);
        console.log("purchase fulfillment: bundle unlocked stories", { purchaseId: purchase.id, productId: key, granted });
      }
    }
    return;
  }

  const boughtPlanId = planIdFromPurchaseKey(key);
  const paidIso = new Date(paidAt || now).toISOString();

  if (userId) {
    const alreadyLinked = subscriptionId ? await db.entities.UserSubscription.filter({ subscriptionId }) : [];
    if (!alreadyLinked || alreadyLinked.length === 0) {
      const mine = await db.entities.UserSubscription.filter({ userId });
      const open = (mine ?? []).find((s) => s.status === "active");
      if (open) {
        // A fresh purchase on top of a membership that was winding down starts it over.
        await db.entities.UserSubscription.update(open.id, {
          planName,
          planId: boughtPlanId ?? open.planId ?? null,
          subscriptionId: subscriptionId ?? open.subscriptionId ?? null,
          currentPeriodEnd: null,
          cancelRequestedAt: null,
          lastPaidAt: paidIso,
        });
      } else {
        await db.entities.UserSubscription.create({
          userId,
          planName,
          planId: boughtPlanId,
          status: "active",
          startedDate: paidIso,
          currentPeriodEnd: null,
          subscriptionId: subscriptionId ?? null,
          lastPaidAt: paidIso,
        });
      }
      console.log("purchase fulfillment: granted membership", { purchaseId: purchase.id, userId, planName });
    }
  }

  if (userId && email) {
    // The club membership the read-along unlocks from. The key is Base44's own and only a
    // convenience for anyone who wants one; the membership itself is the entitlement.
    const members = await db.entities.ClubMember.filter({ user_email: email });
    const existing = (members ?? [])[0];
    const row = {
      user_email: email,
      license_key: existing?.license_key || `ALC-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`,
      plan: planName,
      status: "active",
      currentPeriodEnd: null,
      last_checked: new Date(now).toISOString(),
    };
    if (existing) await db.entities.ClubMember.update(existing.id, row);
    else await db.entities.ClubMember.create(row);
    console.log("purchase fulfillment: club membership active", { purchaseId: purchase.id, member: email, plan: planName });
  }
}

// Grants every payment that was held for this account's email. Called when the buyer signs
// in or up, and from verifyMembership. Safe to call on every sign-in: it does nothing when
// nothing is waiting.
export async function claimAwaitingPurchases(db, user, { now = Date.now() } = {}) {
  const email = String(user?.email || "").trim();
  if (!user?.id || !email) return { claimed: [] };
  const lower = email.toLowerCase();
  const found = [
    ...rowsOf(await db.entities.Base44Purchase.filter({ status: "awaiting_account", buyerEmail: email }, "created_date", 50)),
    ...(lower !== email
      ? rowsOf(await db.entities.Base44Purchase.filter({ status: "awaiting_account", buyerEmail: lower }, "created_date", 50))
      : []),
  ].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i);

  const claimed = [];
  for (const purchase of found) {
    if (String(purchase.buyerEmail || "").toLowerCase() !== lower) continue;
    await grantPurchase(db, purchase, {
      userId: user.id,
      email,
      subscriptionId: purchase.subscriptionId || null,
      paidAt: purchase.paidAt || null,
      now,
    });
    await db.entities.Base44Purchase.update(purchase.id, {
      status: "paid",
      appUserId: user.id,
      claimedAt: new Date(now).toISOString(),
      description: "Paid before the buyer had an account; granted when they signed in with this email.",
    });
    console.log("purchase fulfillment: claimed held purchase", { purchaseId: purchase.id, userId: user.id });
    claimed.push(purchase.id);
  }
  return { claimed };
}
