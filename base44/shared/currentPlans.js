// Which membership rows still grant anything. A UserSubscription or ClubMember row
// names its plan as the checkout titled it ("Reader (monthly)", "Family Plus (founding
// rate, yearly)"), so the billing term in brackets is dropped before comparing. Only a
// plan that is one of the site's own Plans records with a price counts: a row on any
// other plan name, or on the zero-price Free plan, unlocks nothing.

const PRICE_FIELDS = ["monthly_usd", "six_month_usd", "yearly_usd", "monthly_inr", "yearly_inr"];

export function planBaseName(name) {
  return String(name ?? "")
    .trim()
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim()
    .toLowerCase();
}

export function isPaidPlan(plan) {
  return !!plan && PRICE_FIELDS.some((field) => Number(plan[field]) > 0);
}

export function currentPlanNames(plans) {
  return new Set(
    (plans || [])
      .filter(isPaidPlan)
      .map((p) => planBaseName(p.name))
      .filter(Boolean)
  );
}

// `names` is currentPlanNames(...), or null when the Plans records could not be read,
// in which case rows are honoured as before rather than locking every member out.
export function isCurrentPlan(name, names) {
  if (!names) return true;
  return names.has(planBaseName(name));
}

export async function loadCurrentPlanNames(db) {
  try {
    const rows = await db.entities.Plans.list(null, 100);
    return currentPlanNames(Array.isArray(rows) ? rows : rows?.items || []);
  } catch {
    return null;
  }
}
