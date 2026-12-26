// Plans shown to a new customer, and the child-profile counts those plans use.
// Premium and Unlimited stay on their records for anyone who already pays.
// They are hidden from the public lists and refused as a new checkout.
// Classroom stays available on the schools pages.

const PUBLIC_PLAN = /^(free|reader|family plus)$/i;

export function isHiddenFromNewCustomers(plan) {
  const name = String(plan?.name || "").trim();
  return /^(premium|unlimited)$/i.test(name);
}

export function isPublicCustomerPlan(plan) {
  if (!plan || plan.is_active === false) return false;
  const name = String(plan.name || "").trim();
  if (/classroom|school/i.test(name) || plan.isSchool) return true;
  return PUBLIC_PLAN.test(name);
}

// Free 1, Reader 2, Family Plus 4. A plan someone already pays for keeps the
// previous site limit of 4, so an existing Premium or Unlimited membership is
// not reduced.
export function childProfilesForPlanName(name) {
  const clean = String(name || "")
    .replace(/\s*\(.*\)\s*$/, "")
    .trim()
    .toLowerCase();
  if (clean === "reader") return 2;
  if (clean === "family plus") return 4;
  if (clean === "premium" || clean === "unlimited") return 4;
  if (!clean || clean === "free") return 1;
  return 1;
}
