import test from "node:test";
import assert from "node:assert/strict";
import { currentPlanNames, isCurrentPlan, isPaidPlan, loadCurrentPlanNames, planBaseName } from "./currentPlans.js";

test("a plan name is compared without its billing term", () => {
  assert.equal(planBaseName("Reader (monthly)"), "reader");
  assert.equal(planBaseName("Family Plus (founding rate, yearly)"), "family plus");
  assert.equal(planBaseName("  Classroom "), "classroom");
  assert.equal(planBaseName(null), "");
});

test("only priced Plans records are current plans", () => {
  assert.equal(isPaidPlan({ monthly_usd: 0, yearly_usd: 0 }), false);
  assert.equal(isPaidPlan({ yearly_usd: 59 }), true);
  const names = currentPlanNames([
    { name: "Reader", monthly_usd: 6.99 },
    { name: "Family Plus", yearly_usd: 129.99 },
    { name: "Free", monthly_usd: 0 },
    { name: "Premium", monthly_usd: 9.99, is_active: false },
  ]);
  assert.deepEqual([...names].sort(), ["family plus", "premium", "reader"]);
  assert.equal(isCurrentPlan("Reader (yearly)", names), true);
  assert.equal(isCurrentPlan("Premium", names), true);
  for (const retired of ["All Access Books", "All Access Books (annual)", "Family Club", "Free", ""]) {
    assert.equal(isCurrentPlan(retired, names), false, retired);
  }
  assert.equal(isCurrentPlan("anything", null), true);
});

test("an unreadable Plans list yields null, not an empty set", async () => {
  const failing = { entities: { Plans: { list: async () => { throw new Error("down"); } } } };
  assert.equal(await loadCurrentPlanNames(failing), null);
  const ok = { entities: { Plans: { list: async () => [{ name: "Reader", monthly_usd: 6.99 }] } } };
  assert.deepEqual([...(await loadCurrentPlanNames(ok))], ["reader"]);
});
