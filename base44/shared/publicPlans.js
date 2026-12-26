// Same public-plan rule as src/lib/publicPlans.js. Checkout and child profiles
// use this copy so a hidden plan cannot be bought by a new customer, and an
// existing paid plan keeps its current profile limit.

export function isHiddenFromNewCustomers(plan) {
  const name = String(plan?.name || "").trim();
  return /^(premium|unlimited)$/i.test(name);
}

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
