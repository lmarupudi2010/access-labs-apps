import test from "node:test";
import assert from "node:assert/strict";
import { claimAwaitingPurchases, grantPurchase, requiresAccount, resolveAccount } from "./purchaseFulfillment.js";
import { endMembership } from "./membershipLifecycle.js";
import { hasBuyerIntent } from "./checkoutIntent.js";
import { fakeDb } from "./testing/fakeDb.js";

const READER_KEY = "plan:plan-reader:monthly";

function shop(extra = {}) {
  return fakeDb({
    User: [{ id: "u1", email: "albergapps@gmail.com" }],
    DigitalProduct: [
      { id: "dl1", title: "Printable pack" },
      { id: "bundle1", title: "Collection", series_slug: "maple" },
    ],
    ...extra,
  });
}

test("the existing Reader $6.99 test purchase still grants both the subscription and the club membership", async () => {
  const db = shop({
    Base44Purchase: [
      { id: "p1", status: "pending", productId: READER_KEY, productName: "Reader (monthly)", appUserId: "u1", buyerEmail: "albergapps@gmail.com", amount: "6.99", currency: "USD" },
    ],
  });
  const purchase = db.rows("Base44Purchase")[0];
  const { userId, email } = await resolveAccount(db, purchase, null);
  assert.equal(userId, "u1");
  assert.equal(await requiresAccount(db, purchase.productId), true);
  await grantPurchase(db, purchase, { userId, email, subscriptionId: "sub-1", paidAt: "2026-12-12T20:00:00.000Z" });
  const [sub] = db.rows("UserSubscription");
  assert.equal(sub.status, "active");
  assert.equal(sub.planName, "Reader (monthly)");
  assert.equal(sub.planId, "plan-reader");
  assert.equal(sub.subscriptionId, "sub-1");
  assert.equal(sub.lastPaidAt, "2026-12-12T20:00:00.000Z");
  const [club] = db.rows("ClubMember");
  assert.equal(club.status, "active");
  assert.equal(club.user_email, "albergapps@gmail.com");
  assert.match(club.license_key, /^ALC-[0-9A-F]{16}$/);

  // A duplicate delivery changes nothing: one subscription, one club row, same key.
  await grantPurchase(db, purchase, { userId, email, subscriptionId: "sub-1" });
  assert.equal(db.rows("UserSubscription").length, 1);
  assert.equal(db.rows("ClubMember").length, 1);
  assert.equal(db.rows("ClubMember")[0].license_key, club.license_key);
});

test("a signed-out membership buyer whose email matches an account is granted to that account", async () => {
  const db = shop();
  const purchase = { id: "p2", productId: READER_KEY, productName: "Reader (monthly)", appUserId: null, buyerEmail: null };
  const { userId, email } = await resolveAccount(db, purchase, "albergapps@gmail.com");
  assert.equal(userId, "u1");
  assert.equal(email, "albergapps@gmail.com");
});

test("a paid membership with no matching account has no account to grant to", async () => {
  const db = shop();
  const purchase = { id: "p3", productId: READER_KEY, appUserId: null, buyerEmail: "stranger@example.com" };
  const { userId } = await resolveAccount(db, purchase, null);
  assert.equal(userId, null);
  assert.equal(await requiresAccount(db, READER_KEY), true);
});

test("only account-bound purchases are held: plans, top-ups and collections, not a book or a download", async () => {
  const db = shop();
  assert.equal(await requiresAccount(db, READER_KEY), true);
  assert.equal(await requiresAccount(db, "topup:plan-unlimited:2026-12"), true);
  assert.equal(await requiresAccount(db, "bundle1"), true);
  assert.equal(await requiresAccount(db, "book:b1"), false);
  assert.equal(await requiresAccount(db, "dl1"), false);
});

test("a held payment is granted when the same email signs in, once", async () => {
  const db = shop({
    User: [{ id: "u1", email: "albergapps@gmail.com" }, { id: "u2", email: "Newbuyer@Example.com" }],
    Base44Purchase: [
      { id: "held", status: "awaiting_account", productId: READER_KEY, productName: "Reader (monthly)", buyerEmail: "newbuyer@example.com", subscriptionId: "sub-7", paidAt: "2026-12-10T10:00:00.000Z", amount: "6.99" },
      { id: "other", status: "awaiting_account", productId: READER_KEY, productName: "Reader (monthly)", buyerEmail: "someone-else@example.com", subscriptionId: "sub-8" },
    ],
  });
  const stranger = await claimAwaitingPurchases(db, { id: "u1", email: "albergapps@gmail.com" });
  assert.deepEqual(stranger.claimed, []);

  const result = await claimAwaitingPurchases(db, { id: "u2", email: "Newbuyer@Example.com" });
  assert.deepEqual(result.claimed, ["held"]);
  const held = db.rows("Base44Purchase").find((p) => p.id === "held");
  assert.equal(held.status, "paid");
  assert.equal(held.appUserId, "u2");
  assert.ok(held.claimedAt);
  assert.equal(held.paidAt, "2026-12-10T10:00:00.000Z");
  const sub = db.rows("UserSubscription").find((s) => s.userId === "u2");
  assert.equal(sub.status, "active");
  assert.equal(sub.subscriptionId, "sub-7");
  assert.equal(db.rows("ClubMember")[0].user_email, "Newbuyer@Example.com");
  assert.equal(db.rows("Base44Purchase").find((p) => p.id === "other").status, "awaiting_account");

  // Signing in again claims nothing more and writes nothing twice.
  assert.deepEqual((await claimAwaitingPurchases(db, { id: "u2", email: "Newbuyer@Example.com" })).claimed, []);
  assert.equal(db.rows("UserSubscription").filter((s) => s.userId === "u2").length, 1);
});

test("a payment held for an account is not granted if its subscription ended first", async () => {
  const db = shop({
    Base44Purchase: [
      { id: "held", status: "awaiting_account", productId: READER_KEY, productName: "Reader", buyerEmail: "late@example.com", subscriptionId: "sub-7" },
    ],
  });
  await endMembership(db, { subscriptionId: "sub-7", kind: "canceled" });
  assert.equal(db.rows("Base44Purchase")[0].status, "canceled");
  const result = await claimAwaitingPurchases(db, { id: "u9", email: "late@example.com" });
  assert.deepEqual(result.claimed, []);
  assert.equal(db.rows("UserSubscription").length, 0);
});

test("buying a new membership on top of one that was winding down clears the scheduled end", async () => {
  const db = shop({
    UserSubscription: [
      { id: "s1", userId: "u1", planName: "Reader (monthly)", status: "active", subscriptionId: "sub-old", currentPeriodEnd: "2026-12-20T00:00:00.000Z", cancelRequestedAt: "2026-12-12T00:00:00.000Z" },
    ],
    ClubMember: [{ id: "c1", user_email: "albergapps@gmail.com", license_key: "ALC-KEEP", plan: "Reader (monthly)", status: "active", currentPeriodEnd: "2026-12-20T00:00:00.000Z" }],
  });
  await grantPurchase(db, { id: "p5", productId: "plan:plan-reader:yearly", productName: "Reader (yearly)" }, { userId: "u1", email: "albergapps@gmail.com", subscriptionId: "sub-new" });
  const sub = db.rows("UserSubscription")[0];
  assert.equal(sub.subscriptionId, "sub-new");
  assert.equal(sub.currentPeriodEnd, null);
  assert.equal(sub.cancelRequestedAt, null);
  assert.equal(db.rows("ClubMember")[0].currentPeriodEnd, null);
  assert.equal(db.rows("ClubMember")[0].license_key, "ALC-KEEP");
});

test("PR 20 rule is untouched: a checkout still starts only from the buyer's own click", () => {
  assert.equal(hasBuyerIntent({ planId: "p", intent: "buyer_click" }), true);
  assert.equal(hasBuyerIntent({ planId: "p" }), false);
  assert.equal(hasBuyerIntent(null), false);
});
