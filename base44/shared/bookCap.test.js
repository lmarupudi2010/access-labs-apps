import test from "node:test";
import assert from "node:assert/strict";
import * as server from "./bookCap.js";
import * as client from "../../src/lib/bookCap.js";

const {
  activeTopUp,
  admittedBooks,
  booksLabel,
  capAccountKey,
  capOffer,
  capScope,
  monthEndsAt,
  monthKey,
  monthlyBookLimit,
  monthResetsAt,
  parseTopUpPurchaseKey,
  planIdFromPurchaseKey,
  planNameMatches,
  readSlotKey,
  topUpPurchaseKey,
} = server;

const reader = { id: "r", name: "Reader", monthly_book_limit: 100, cap_scope: "user", upgrade_to_plan: "p" };
const premium = { id: "p", name: "Premium", monthly_usd: 9.99, yearly_usd: 99.99, monthly_book_limit: 200, upgrade_to_plan: "u" };
const family = {
  id: "f",
  name: "Family Plus",
  monthly_book_limit: 200,
  cap_scope: "family",
  upgrade_to_plan: "u",
  offers_month_topup: true,
};
const unlimited = { id: "u", name: "Unlimited", monthly_usd: 14.99, yearly_usd: 149.99, monthly_book_limit: null, month_topup_usd: 14.99 };

test("monthly_book_limit: a positive number caps, null or empty is unlimited", () => {
  assert.equal(monthlyBookLimit(reader), 100);
  assert.equal(monthlyBookLimit({ monthly_book_limit: "200" }), 200);
  assert.equal(monthlyBookLimit(unlimited), null);
  assert.equal(monthlyBookLimit({}), null);
  assert.equal(monthlyBookLimit({ monthly_book_limit: "" }), null);
  assert.equal(monthlyBookLimit({ monthly_book_limit: 0 }), null);
  assert.equal(monthlyBookLimit(null), null);
});

test("cap scope defaults to per member", () => {
  assert.equal(capScope(family), "family");
  assert.equal(capScope(reader), "user");
  assert.equal(capScope({}), "user");
});

test("card labels for the four tiers, the same on server and client", () => {
  const want = [
    [reader, "100 books a month"],
    [premium, "200 books a month"],
    [family, "200 books a month, shared by the family"],
    [unlimited, "Unlimited books"],
  ];
  for (const [plan, label] of want) {
    assert.equal(booksLabel(plan), label);
    assert.equal(client.booksLabel(plan), label);
    assert.equal(client.monthlyBookLimit(plan), monthlyBookLimit(plan));
    assert.equal(client.capScope(plan), capScope(plan));
  }
});

test("calendar months in UTC", () => {
  assert.equal(monthKey(new Date("2026-12-31T23:59:59Z")), "2026-12");
  assert.equal(monthKey(new Date("2027-01-01T00:00:00Z")), "2027-01");
  assert.equal(monthResetsAt("2026-12"), "2027-01-01T00:00:00.000Z");
  assert.equal(monthEndsAt("2026-12"), "2026-12-31T23:59:59.999Z");
  assert.equal(monthEndsAt("2027-02"), "2027-02-28T23:59:59.999Z");
});

test("one slot per account, month and book", () => {
  assert.equal(capAccountKey("family", "owner1"), "family:owner1");
  assert.equal(capAccountKey("user", "u1"), "user:u1");
  assert.equal(readSlotKey("family:owner1", "2026-12", "b1"), "family:owner1|2026-12|b1");
});

const row = (book_id, at, id = `${book_id}-${at}`) => ({
  id,
  book_id,
  created_date: new Date(Date.UTC(2026, 11, 1, 0, 0, at)).toISOString(),
});

test("re-opening a book does not count twice", () => {
  const rows = [row("a", 1), row("b", 2), row("a", 3), row("a", 4, "dup")];
  const { used, order } = admittedBooks(rows, 100);
  assert.equal(used, 2);
  assert.deepEqual(order, ["a", "b"]);
});

test("book 101 is not admitted on a 100-book plan", () => {
  const rows = Array.from({ length: 101 }, (_, i) => row(`b${i}`, i));
  const { admitted, used } = admittedBooks(rows, 100);
  assert.equal(used, 100);
  assert.ok(admitted.has("b99"));
  assert.ok(!admitted.has("b100"));
});

test("racing writers: the first opens by time then id win, whatever order rows arrive in", () => {
  const rows = [row("late", 5), row("x", 5, "b"), row("y", 5, "a"), row("first", 1)];
  const { admitted } = admittedBooks(rows.reverse(), 2);
  assert.deepEqual([...admitted], ["first", "y"]);
});

test("a family's members share one count", () => {
  // Rows from two readers under the same family account count once per book.
  const rows = [
    { ...row("a", 1), reader_user_id: "mum" },
    { ...row("a", 2), reader_user_id: "dad" },
    { ...row("b", 3), reader_user_id: "dad" },
  ];
  assert.equal(admittedBooks(rows, 200).used, 2);
});

test("a top-up lifts the cap until the end of its month only", () => {
  const t = { month: "2026-12", unlimited_until: monthEndsAt("2026-12") };
  assert.ok(activeTopUp([t], "2026-12", new Date("2026-12-31T23:00:00Z")));
  assert.equal(activeTopUp([t], "2027-01", new Date("2027-01-01T00:00:01Z")), null);
  assert.equal(activeTopUp([t], "2026-12", new Date("2027-01-01T00:00:00Z")), null);
});

test("purchase keys", () => {
  assert.equal(planIdFromPurchaseKey("plan:abc:monthly"), "abc");
  assert.equal(planIdFromPurchaseKey("plan:abc:yearly:inr"), "abc");
  assert.equal(planIdFromPurchaseKey("book:abc"), null);
  assert.equal(topUpPurchaseKey("u", "2026-12"), "topup:u:2026-12");
  assert.deepEqual(parseTopUpPurchaseKey("topup:u:2026-12"), { planId: "u", month: "2026-12" });
  assert.equal(parseTopUpPurchaseKey("plan:u:monthly"), null);
  assert.ok(planNameMatches("Reader (monthly)", "Reader"));
  assert.ok(!planNameMatches("Reader (monthly)", "Premium"));
});

test("Reader at the cap is offered Premium, with no top-up", () => {
  const offer = capOffer({ plan: reader, upgradePlan: premium, month: "2026-12", used: 100, limit: 100 });
  assert.equal(offer.upgrade.planId, "p");
  assert.equal(offer.upgrade.monthlyUsd, 9.99);
  assert.equal(offer.upgrade.yearlyUsd, 99.99);
  assert.equal(offer.upgrade.booksLabel, "200 books a month");
  assert.equal(offer.topUp, null);
  assert.equal(offer.scope, "user");
  assert.equal(offer.resetsAt, "2027-01-01T00:00:00.000Z");
});

test("Family Plus at the cap is offered the one-time top-up first, then the switch", () => {
  const offer = capOffer({ plan: family, upgradePlan: unlimited, month: "2026-12", used: 200, limit: 200 });
  assert.equal(offer.scope, "family");
  assert.deepEqual(offer.topUp, {
    planId: "u",
    name: "Unlimited",
    amountUsd: 14.99,
    until: "2026-12-31T23:59:59.999Z",
    monthName: "December",
  });
  assert.equal(offer.upgrade.planId, "u");
  assert.equal(offer.upgrade.booksLabel, "Unlimited books");
});

// Price lives on the upgrade target (Unlimited.month_topup_usd). Family Plus only
// sets offers_month_topup; its own month_topup_usd stays null by design.
test("Family Plus with null month_topup_usd still tops up at Unlimited's price", () => {
  const offering = { ...family, month_topup_usd: null, offers_month_topup: true };
  const target = { ...unlimited, month_topup_usd: 14.99, offers_month_topup: false };
  const offer = capOffer({ plan: offering, upgradePlan: target, month: "2026-12", used: 200, limit: 200 });
  assert.equal(offer.topUp?.amountUsd, 14.99);
  assert.equal(offer.topUp?.planId, target.id);
});

test("a plan that is not active is never offered", () => {
  const hidden = { ...unlimited, is_active: false };
  const offer = capOffer({ plan: family, upgradePlan: hidden, month: "2026-12", used: 200, limit: 200 });
  assert.equal(offer.upgrade, null);
  assert.equal(offer.topUp, null);
});
