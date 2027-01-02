import test from "node:test";
import assert from "node:assert/strict";
import {
  childProfilesForPlanName,
  isHiddenFromNewCustomers,
  isPublicCustomerPlan,
} from "./publicPlans.js";

test("new customers see Free, Reader and Family Plus", () => {
  assert.equal(isPublicCustomerPlan({ name: "Free", is_active: true }), true);
  assert.equal(isPublicCustomerPlan({ name: "Reader", is_active: true }), true);
  assert.equal(isPublicCustomerPlan({ name: "Family Plus", is_active: true }), true);
  assert.equal(isPublicCustomerPlan({ name: "Classroom", is_active: true }), true);
  assert.equal(isPublicCustomerPlan({ name: "Premium", is_active: true }), false);
  assert.equal(isPublicCustomerPlan({ name: "Unlimited", is_active: true }), false);
  assert.equal(isHiddenFromNewCustomers({ name: "Premium" }), true);
  assert.equal(isHiddenFromNewCustomers({ name: "Reader" }), false);
});

test("child profiles are 1, 2 and 4 on the public plans", () => {
  assert.equal(childProfilesForPlanName("Free"), 1);
  assert.equal(childProfilesForPlanName("Reader"), 2);
  assert.equal(childProfilesForPlanName("Family Plus"), 4);
  assert.equal(childProfilesForPlanName("Premium"), 4);
  assert.equal(childProfilesForPlanName("Unlimited"), 4);
});
