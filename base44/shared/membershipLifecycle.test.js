import test from "node:test";
import assert from "node:assert/strict";
import {
  endMembership,
  expireAbandonedPurchases,
  expireEndedMemberships,
  isExemptFromExpiry,
  isLiveMembershipRow,
  membershipHealthReport,
  recordSubscriptionPayment,
  resumeMembership,
  scheduleMembershipEnd,
} from "./membershipLifecycle.js";
import { fakeDb } from "./testing/fakeDb.js";

const NOW = Date.UTC(2026, 11, 12, 20, 0, 0);
const DAY = 24 * 60 * 60 * 1000;
const iso = (ms) => new Date(ms).toISOString();

// Rao's real test purchase: Reader monthly on albergapps@gmail.com.
function readerMember(extra = {}) {
  return fakeDb({
    User: [{ id: "u1", email: "albergapps@gmail.com" }],
    UserSubscription: [
      { id: "s1", userId: "u1", planName: "Reader (monthly)", status: "active", subscriptionId: "sub-1", ...extra },
    ],
    ClubMember: [{ id: "c1", user_email: "albergapps@gmail.com", license_key: "ALC-1", plan: "Reader (monthly)", status: "active" }],
    Base44Purchase: [
      { id: "p1", status: "paid", productId: "plan:plan-reader:monthly", subscriptionId: "sub-1", buyerEmail: "albergapps@gmail.com", appUserId: "u1", amount: "6.99", paidAt: iso(NOW - 3 * DAY) },
    ],
  });
}

test("a membership row is live only while active and before any scheduled end", () => {
  assert.equal(isLiveMembershipRow({ status: "active" }, NOW), true);
  assert.equal(isLiveMembershipRow({ status: "active", currentPeriodEnd: iso(NOW + DAY) }, NOW), true);
  assert.equal(isLiveMembershipRow({ status: "active", currentPeriodEnd: iso(NOW - 1) }, NOW), false);
  assert.equal(isLiveMembershipRow({ status: "inactive" }, NOW), false);
  assert.equal(isLiveMembershipRow({ status: "paused" }, NOW), false);
  assert.equal(isLiveMembershipRow({ status: "active", currentPeriodEnd: "not a date" }, NOW), true);
});

test("a cancel event switches off BOTH the subscription and the club membership", async () => {
  const db = readerMember();
  const result = await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW });
  assert.equal(result.subscriptions, 1);
  assert.equal(result.clubRows, 1);
  const [sub] = db.rows("UserSubscription");
  assert.equal(sub.status, "expired");
  assert.equal(sub.endReason, "canceled");
  assert.equal(db.rows("ClubMember")[0].status, "inactive");
  // The purchase record is kept as paid, with the cancel date stamped.
  const [purchase] = db.rows("Base44Purchase");
  assert.equal(purchase.status, "paid");
  assert.equal(purchase.canceledAt, iso(NOW));
});

test("repeating the cancel event changes nothing", async () => {
  const db = readerMember();
  await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW });
  const again = await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW + 5000 });
  assert.equal(again.subscriptions, 0);
  assert.equal(db.rows("UserSubscription")[0].status, "expired");
  assert.equal(db.rows("UserSubscription")[0].endedAt, iso(NOW));
  assert.equal(db.rows("ClubMember")[0].status, "inactive");
  assert.equal(db.rows("Base44Purchase")[0].canceledAt, iso(NOW));
});

test("a club row left active by the old cancel path is repaired on the next event", async () => {
  const db = readerMember({ status: "expired" });
  await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW });
  assert.equal(db.rows("ClubMember")[0].status, "inactive");
});

test("the club membership stays on when the account holds another live subscription", async () => {
  const db = fakeDb({
    User: [{ id: "u1", email: "a@x.com" }],
    UserSubscription: [
      { id: "s1", userId: "u1", planName: "Reader", status: "active", subscriptionId: "sub-1" },
      { id: "s2", userId: "u1", planName: "Family Plus", status: "active", subscriptionId: "sub-2" },
    ],
    ClubMember: [{ id: "c1", user_email: "a@x.com", license_key: "K", plan: "Family Plus", status: "active" }],
    Base44Purchase: [{ id: "p1", status: "paid", subscriptionId: "sub-1", productId: "plan:r:monthly" }],
  });
  await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW });
  assert.equal(db.rows("UserSubscription").find((s) => s.id === "s1").status, "expired");
  assert.equal(db.rows("UserSubscription").find((s) => s.id === "s2").status, "active");
  assert.equal(db.rows("ClubMember")[0].status, "active");
});

test("a soft cancel keeps access until the paid period ends, then the sweep switches it off", async () => {
  const db = readerMember();
  const periodEnd = iso(NOW + 10 * DAY);
  const scheduled = await scheduleMembershipEnd(db, { subscriptionId: "sub-1", endsAt: periodEnd, now: NOW });
  assert.equal(scheduled.subscriptions, 1);
  const sub = db.rows("UserSubscription")[0];
  const club = db.rows("ClubMember")[0];
  assert.equal(sub.status, "active");
  assert.equal(sub.currentPeriodEnd, periodEnd);
  assert.equal(club.currentPeriodEnd, periodEnd);
  assert.equal(isLiveMembershipRow(sub, NOW + 9 * DAY), true);
  assert.equal(isLiveMembershipRow(club, NOW + 9 * DAY), true);
  // After the period end the read-side check already refuses both rows ...
  assert.equal(isLiveMembershipRow(sub, NOW + 10 * DAY + 1), false);
  assert.equal(isLiveMembershipRow(club, NOW + 10 * DAY + 1), false);
  // ... the sweep leaves a running membership alone, and ends it once the period is over.
  assert.equal((await expireEndedMemberships(db, { now: NOW + 5 * DAY })).ended.length, 0);
  const swept = await expireEndedMemberships(db, { now: NOW + 10 * DAY + 60_000 });
  assert.equal(swept.ended.length, 1);
  assert.equal(db.rows("UserSubscription")[0].status, "expired");
  assert.equal(db.rows("UserSubscription")[0].endReason, "period_end");
  assert.equal(db.rows("ClubMember")[0].status, "inactive");
});

test("the sweep dry run reports without changing anything", async () => {
  const db = readerMember({ cancelRequestedAt: iso(NOW - 20 * DAY), currentPeriodEnd: iso(NOW - DAY) });
  const result = await expireEndedMemberships(db, { now: NOW, dryRun: true });
  assert.equal(result.ended.length, 1);
  assert.equal(db.rows("UserSubscription")[0].status, "active");
});

test("an end event during a period-end cancellation is held back, an immediate cancel is not", async () => {
  const db = readerMember();
  await scheduleMembershipEnd(db, { subscriptionId: "sub-1", endsAt: iso(NOW + 10 * DAY), now: NOW });
  const held = await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW + DAY });
  assert.equal(held.deferred, 1);
  assert.equal(db.rows("UserSubscription")[0].status, "active");
  assert.equal(db.rows("ClubMember")[0].status, "active");
  assert.equal(db.rows("Base44Purchase")[0].canceledAt, undefined);

  // The same event landing at the period end ends it.
  const atEnd = await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW + 10 * DAY });
  assert.equal(atEnd.subscriptions, 1);
  assert.equal(db.rows("UserSubscription")[0].status, "expired");

  const db2 = readerMember();
  await scheduleMembershipEnd(db2, { subscriptionId: "sub-1", endsAt: iso(NOW + 10 * DAY), now: NOW });
  await endMembership(db2, { subscriptionId: "sub-1", kind: "canceled", force: true, now: NOW + DAY });
  assert.equal(db2.rows("UserSubscription")[0].status, "expired");
  assert.equal(db2.rows("ClubMember")[0].status, "inactive");
});

test("pause removes access and resume restores it, but never revives a cancelled membership", async () => {
  const db = readerMember();
  await endMembership(db, { subscriptionId: "sub-1", kind: "paused", now: NOW });
  assert.equal(db.rows("UserSubscription")[0].status, "paused");
  assert.equal(db.rows("ClubMember")[0].status, "inactive");
  assert.equal((await resumeMembership(db, { subscriptionId: "sub-1", now: NOW + DAY })).subscriptions, 1);
  assert.equal(db.rows("UserSubscription")[0].status, "active");
  assert.equal(db.rows("ClubMember")[0].status, "active");

  await endMembership(db, { subscriptionId: "sub-1", kind: "canceled", now: NOW + 2 * DAY });
  assert.equal((await resumeMembership(db, { subscriptionId: "sub-1", now: NOW + 3 * DAY })).subscriptions, 0);
  assert.equal(db.rows("UserSubscription")[0].status, "expired");
});

test("a subscription row written before the id was stored is found through its purchase", async () => {
  const db = fakeDb({
    User: [{ id: "u1", email: "a@x.com" }],
    UserSubscription: [{ id: "s1", userId: "u1", planName: "Reader", status: "active" }],
    ClubMember: [{ id: "c1", user_email: "a@x.com", license_key: "K", plan: "Reader", status: "active" }],
    Base44Purchase: [{ id: "p1", status: "paid", subscriptionId: "sub-9", appUserId: "u1", productId: "plan:r:monthly" }],
  });
  await endMembership(db, { subscriptionId: "sub-9", kind: "canceled", now: NOW });
  assert.equal(db.rows("UserSubscription")[0].status, "expired");
  assert.equal(db.rows("ClubMember")[0].status, "inactive");
});

test("an unknown subscription id is reported as not found, not as success", async () => {
  const result = await endMembership(readerMember(), { subscriptionId: "nope", now: NOW });
  assert.equal(result.found, false);
});

test("renewals move lastPaidAt forward once, never back, and lift a stale scheduled end", async () => {
  const db = readerMember({ lastPaidAt: iso(NOW - 3 * DAY), lastOrderId: "o1" });
  await recordSubscriptionPayment(db, { subscriptionId: "sub-1", paidAt: iso(NOW - 10 * DAY), orderId: "old", now: NOW });
  assert.equal(db.rows("UserSubscription")[0].lastPaidAt, iso(NOW - 3 * DAY));
  await recordSubscriptionPayment(db, { subscriptionId: "sub-1", paidAt: iso(NOW + 28 * DAY), orderId: "o2", now: NOW });
  assert.equal(db.rows("UserSubscription")[0].lastPaidAt, iso(NOW + 28 * DAY));
  assert.equal(db.rows("UserSubscription")[0].lastOrderId, "o2");

  await scheduleMembershipEnd(db, { subscriptionId: "sub-1", endsAt: iso(NOW + 30 * DAY), now: NOW + 29 * DAY });
  await recordSubscriptionPayment(db, { subscriptionId: "sub-1", paidAt: iso(NOW + 29 * DAY + 3600_000), now: NOW + 29 * DAY });
  assert.equal(db.rows("UserSubscription")[0].currentPeriodEnd, null);
  assert.equal(db.rows("UserSubscription")[0].cancelRequestedAt, null);
});

test("a payment seen before the cancel request does not lift the scheduled end", async () => {
  const db = readerMember();
  await scheduleMembershipEnd(db, { subscriptionId: "sub-1", endsAt: iso(NOW + 10 * DAY), now: NOW });
  await recordSubscriptionPayment(db, { subscriptionId: "sub-1", paidAt: iso(NOW - DAY), now: NOW });
  assert.equal(db.rows("UserSubscription")[0].currentPeriodEnd, iso(NOW + 10 * DAY));
});

test("abandoned checkouts are marked expired after 24 hours and never deleted", async () => {
  const db = fakeDb({
    Base44Purchase: [
      { id: "old", status: "pending", productId: "plan:r:monthly", created_date: iso(NOW - 2 * DAY) },
      { id: "fresh", status: "pending", productId: "plan:r:monthly", created_date: iso(NOW - 60 * 60 * 1000) },
      { id: "paid", status: "paid", productId: "plan:r:monthly", amount: "6.99", created_date: iso(NOW - 9 * DAY) },
    ],
  });
  const dry = await expireAbandonedPurchases(db, { now: NOW, dryRun: true });
  assert.deepEqual(dry.expired.map((p) => p.id), ["old"]);
  assert.equal(db.rows("Base44Purchase").find((p) => p.id === "old").status, "pending");

  const result = await expireAbandonedPurchases(db, { now: NOW });
  assert.deepEqual(result.expired.map((p) => p.id), ["old"]);
  const rows = db.rows("Base44Purchase");
  assert.equal(rows.length, 3);
  assert.equal(rows.find((p) => p.id === "old").status, "expired");
  assert.equal(rows.find((p) => p.id === "old").expiredAt, iso(NOW));
  assert.equal(rows.find((p) => p.id === "fresh").status, "pending");
  assert.equal(rows.find((p) => p.id === "paid").status, "paid");
  assert.equal(rows.find((p) => p.id === "paid").amount, "6.99");
});

test("the health report names stale renewals and payments waiting for an account", async () => {
  const db = fakeDb({
    UserSubscription: [
      { id: "s1", userId: "u1", status: "active", subscriptionId: "sub-1", lastPaidAt: iso(NOW - 60 * DAY) },
      { id: "s2", userId: "u2", status: "active", subscriptionId: "sub-2", lastPaidAt: iso(NOW - 5 * DAY) },
    ],
    Base44Purchase: [
      { id: "p1", status: "paid", subscriptionId: "sub-1", productId: "plan:r:monthly", paidAt: iso(NOW - 60 * DAY) },
      { id: "p2", status: "paid", subscriptionId: "sub-2", productId: "plan:r:monthly", paidAt: iso(NOW - 5 * DAY) },
      { id: "p3", status: "awaiting_account", buyerEmail: "x@y.com", productId: "plan:r:monthly", paidAt: iso(NOW - DAY) },
    ],
  });
  const report = await membershipHealthReport(db, { now: NOW });
  assert.deepEqual(report.staleRenewals.map((s) => s.id), ["s1"]);
  assert.deepEqual(report.awaitingAccount.map((p) => p.id), ["p3"]);
});

test("the record 133 pending row is skipped by the sweep until 18 Dec, then handled like any other", async () => {
  const seed = () =>
    fakeDb({
      Base44Purchase: [
        { id: "6b1d7363aaaaaaaaaaaaaaaa", status: "pending", productId: "dl133", amount: "14.99", created_date: iso(NOW - 20 * DAY) },
        { id: "other-old", status: "pending", productId: "plan:r:monthly", created_date: iso(NOW - 20 * DAY) },
      ],
    });
  const db = seed();
  const result = await expireAbandonedPurchases(db, { now: NOW });
  assert.deepEqual(result.expired.map((p) => p.id), ["other-old"]);
  assert.equal(db.rows("Base44Purchase").find((p) => p.id.startsWith("6b1d7363")).status, "pending");

  const lastDay = Date.UTC(2026, 11, 19, 5, 59);
  assert.equal(isExemptFromExpiry({ id: "6b1d7363x" }, lastDay), true);
  const later = seed();
  const after = await expireAbandonedPurchases(later, { now: Date.UTC(2026, 11, 19, 6, 1) });
  assert.equal(after.expired.length, 2);
  assert.equal(later.rows("Base44Purchase").length, 2);
});
