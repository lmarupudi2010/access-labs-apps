import test from "node:test";
import assert from "node:assert/strict";
import { checkBookAccess } from "./entitlements.ts";

function fakeBase44(seed = {}) {
  const tables = {};
  const table = (name) => (tables[name] ||= []);
  for (const [name, rows] of Object.entries(seed)) {
    tables[name] = rows.map((row) => ({ ...row }));
  }
  const matches = (row, query) =>
    Object.entries(query || {}).every(([key, want]) => {
      if (want && typeof want === "object" && Array.isArray(want.$in)) return want.$in.includes(row[key]);
      return row[key] === want;
    });
  const entity = (name) => ({
    async filter(query) {
      return table(name).filter((row) => matches(row, query)).map((row) => ({ ...row }));
    },
    async list() {
      return table(name).map((row) => ({ ...row }));
    },
    async get(id) {
      const row = table(name).find((item) => item.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      return { ...row };
    },
  });
  const db = { entities: new Proxy({}, { get: (_t, name) => entity(String(name)) }) };
  return { entities: db.entities, asServiceRole: db };
}

const farm = {
  id: "farm",
  title: "Down on the Farm",
  bookType: "Coloring Book",
  category: "Coloring Book",
  isPublished: true,
  isFree: false,
  subscriptionEligible: true,
  readAlongEnabled: false,
  pageCount: 102,
};
const story = {
  id: "story",
  title: "A Story",
  bookType: "Storybook",
  category: "Picture Book",
  isPublished: true,
  isFree: false,
  subscriptionEligible: true,
  readAlongEnabled: false,
  pageCount: 12,
};
const reader = { id: "u1", role: "user", email: "reader@example.com" };
const plans = [{ id: "reader", name: "Reader", monthly_usd: 6.99, is_active: true, monthly_book_limit: 100 }];

test("a story with read-along off still refuses the online reader", async () => {
  const base44 = fakeBase44({ Book: [story] });
  const access = await checkBookAccess(base44, reader, "story");
  assert.equal(access.hasAccess, false);
  assert.equal(access.reason, "read_along_disabled");
});

test("a story with read-along off still opens its files to a buyer", async () => {
  const base44 = fakeBase44({
    Book: [story],
    Base44Purchase: [{ productId: "book:story", status: "paid", appUserId: "u1", buyerEmail: reader.email }],
  });
  const access = await checkBookAccess(base44, reader, "story", { forFiles: true });
  assert.equal(access.hasAccess, true);
  assert.equal(access.accessType, "purchase");
});

test("a coloring book with read-along off opens to a buyer without forFiles", async () => {
  const base44 = fakeBase44({
    Book: [farm],
    Base44Purchase: [{ productId: "book:farm", status: "paid", appUserId: "u1", buyerEmail: reader.email }],
  });
  const access = await checkBookAccess(base44, reader, "farm");
  assert.equal(access.hasAccess, true);
  assert.equal(access.accessType, "purchase");
  assert.notEqual(access.reason, "read_along_disabled");
});

test("a coloring book with read-along off opens to a member", async () => {
  const base44 = fakeBase44({
    Book: [farm],
    Plans: plans,
    ClubMember: [{ user_email: reader.email, status: "active", plan: "Reader (monthly)" }],
    UserSubscription: [{ userId: reader.id, status: "active", planName: "Reader (monthly)", planId: "reader" }],
  });
  const access = await checkBookAccess(base44, reader, "farm", { readCap: "peek" });
  assert.equal(access.hasAccess, true);
  assert.equal(access.accessType, "club");
});

test("a coloring book with read-along off still asks a signed-out visitor to sign in", async () => {
  const base44 = fakeBase44({ Book: [farm] });
  const access = await checkBookAccess(base44, null, "farm");
  assert.equal(access.hasAccess, false);
  assert.equal(access.reason, "auth_required");
});

test("a coloring book with read-along off stays closed without purchase or membership", async () => {
  const base44 = fakeBase44({ Book: [farm], Plans: plans });
  const access = await checkBookAccess(base44, reader, "farm");
  assert.equal(access.hasAccess, false);
  assert.equal(access.reason, "no_entitlement");
});
