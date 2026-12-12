import test from "node:test";
import assert from "node:assert/strict";
import { readCapCheck, subscriberPlan } from "./readCap.ts";

// An in-memory stand-in for the Base44 entities readCap touches. Every await
// yields, so concurrent calls interleave the way real requests do.
function fakeBase44(seed = {}) {
  let clock = Date.UTC(2026, 11, 1);
  let seq = 0;
  const tables = {};
  const table = (name) => (tables[name] ||= []);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const matches = (row, q) =>
    Object.entries(q || {}).every(([k, v]) => {
      if (v && typeof v === "object" && Array.isArray(v.$in)) return v.$in.includes(row[k]);
      return row[k] === v;
    });
  const entity = (name) => ({
    async filter(q, sort, limit) {
      await tick();
      let rows = table(name).filter((r) => matches(r, q)).map((r) => ({ ...r }));
      if (sort === "created_date") rows.sort((a, b) => a.created_date.localeCompare(b.created_date));
      return limit ? rows.slice(0, limit) : rows;
    },
    async list() {
      await tick();
      return table(name).map((r) => ({ ...r }));
    },
    async get(id) {
      await tick();
      const r = table(name).find((x) => x.id === id);
      if (!r) throw new Error("not found");
      return { ...r };
    },
    async create(data) {
      await tick();
      clock += 1000;
      const r = { ...data, id: `${name}-${++seq}`, created_date: new Date(clock).toISOString() };
      table(name).push(r);
      return { ...r };
    },
    async delete(id) {
      await tick();
      tables[name] = table(name).filter((r) => r.id !== id);
    },
  });
  for (const [name, rows] of Object.entries(seed)) tables[name] = rows.map((r) => ({ ...r }));
  const db = { entities: new Proxy({}, { get: (_, name) => entity(String(name)) }) };
  return { base44: { asServiceRole: db, entities: db.entities }, tables };
}

const plans = [
  { id: "reader", name: "Reader", monthly_book_limit: 3, cap_scope: "user", upgrade_to_plan: "premium" },
  { id: "premium", name: "Premium", monthly_usd: 9.99, yearly_usd: 99.99, monthly_book_limit: 200, upgrade_to_plan: "unlimited", is_active: true },
  { id: "family", name: "Family Plus", monthly_book_limit: 2, cap_scope: "family", upgrade_to_plan: "unlimited", offers_month_topup: true },
  { id: "unlimited", name: "Unlimited", monthly_usd: 14.99, yearly_usd: 149.99, month_topup_usd: 14.99, is_active: true },
];

const member = (planId, userId = "u1") => ({
  Plans: plans,
  UserSubscription: [{ id: "s1", userId, status: "active", planId, planName: planId }],
});

const user = { id: "u1", email: "u1@example.com" };

test("the plan comes from the subscription's planId, then the paid purchase key", async () => {
  const { base44 } = fakeBase44(member("reader"));
  assert.equal((await subscriberPlan(base44.asServiceRole, user)).id, "reader");
  const fromPurchase = fakeBase44({
    Plans: plans,
    UserSubscription: [{ id: "s1", userId: "u1", status: "active", planName: "Family Plus (monthly)" }],
    Base44Purchase: [{ id: "p1", appUserId: "u1", status: "paid", productId: "plan:family:monthly", paidAt: "2026-12-01" }],
  });
  assert.equal((await subscriberPlan(fromPurchase.base44.asServiceRole, user)).id, "family");
  const byName = fakeBase44({
    Plans: plans,
    UserSubscription: [{ id: "s1", userId: "u1", status: "active", planName: "Premium (yearly)" }],
  });
  assert.equal((await subscriberPlan(byName.base44.asServiceRole, user)).id, "premium");
});

test("an unlimited or unknown plan is not capped", async () => {
  const { base44, tables } = fakeBase44(member("unlimited"));
  assert.deepEqual(await readCapCheck(base44, user, "b1"), { capped: false });
  assert.equal((tables.BookMonthlyRead || []).length, 0);
  const none = fakeBase44({ Plans: plans });
  assert.deepEqual(await readCapCheck(none.base44, user, "b1"), { capped: false });
});

test("distinct books count once, and the book past the limit is refused", async () => {
  const { base44, tables } = fakeBase44(member("reader"));
  for (const b of ["b1", "b2", "b1", "b3", "b2"]) {
    assert.equal((await readCapCheck(base44, user, b)).allowed, true, b);
  }
  assert.equal(tables.BookMonthlyRead.length, 3);
  const fourth = await readCapCheck(base44, user, "b4");
  assert.equal(fourth.allowed, false);
  assert.equal(fourth.info.used, 3);
  assert.equal(fourth.info.upgrade.planId, "premium");
  assert.equal(fourth.info.topUp, null);
  assert.equal(tables.BookMonthlyRead.length, 3);
  // A book already opened this month still opens.
  assert.equal((await readCapCheck(base44, user, "b2")).allowed, true);
});

test("peek and opened never write", async () => {
  const { base44, tables } = fakeBase44(member("reader"));
  assert.equal((await readCapCheck(base44, user, "b1", { mode: "peek" })).allowed, true);
  const opened = await readCapCheck(base44, user, "b1", { mode: "opened" });
  assert.equal(opened.allowed, false);
  assert.equal(opened.notOpened, true);
  assert.equal((tables.BookMonthlyRead || []).length, 0);
  await readCapCheck(base44, user, "b1");
  assert.equal((await readCapCheck(base44, user, "b1", { mode: "opened" })).allowed, true);
});

test("concurrent opens never admit more than the limit", async () => {
  const { base44, tables } = fakeBase44(member("reader"));
  const results = await Promise.all(
    ["a", "b", "c", "d", "e", "f"].map((b) => readCapCheck(base44, user, b))
  );
  assert.equal(results.filter((r) => r.allowed).length, 3);
  const books = new Set(tables.BookMonthlyRead.map((r) => r.book_id));
  assert.equal(books.size, 3);
});

test("concurrent opens of the same book leave one row", async () => {
  const { base44, tables } = fakeBase44(member("reader"));
  const results = await Promise.all([1, 2, 3].map(() => readCapCheck(base44, user, "same")));
  assert.ok(results.every((r) => r.allowed));
  assert.equal(tables.BookMonthlyRead.length, 1);
});

test("Family Plus counts on the owner's family account and offers the top-up", async () => {
  const { base44, tables } = fakeBase44(member("family"));
  await readCapCheck(base44, user, "b1");
  await readCapCheck(base44, user, "b2");
  assert.ok(tables.BookMonthlyRead.every((r) => r.account_key === "family:u1" && r.scope === "family"));
  const third = await readCapCheck(base44, user, "b3");
  assert.equal(third.allowed, false);
  assert.equal(third.info.scope, "family");
  assert.equal(third.info.topUp.amountUsd, 14.99);
  assert.equal(third.info.upgrade.planId, "unlimited");
});

test("a paid top-up lifts the family cap for the rest of the month", async () => {
  const month = new Date().toISOString().slice(0, 7);
  const { base44 } = fakeBase44({
    ...member("family"),
    BookCapTopUp: [
      {
        id: "t1",
        account_key: "family:u1",
        month,
        unlimited_until: new Date(Date.now() + 3600_000).toISOString(),
        purchase_id: "p1",
      },
    ],
  });
  assert.deepEqual(await readCapCheck(base44, user, "b9"), { capped: false, topUp: true });
});
