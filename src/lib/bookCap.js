// Client side of the monthly book cap. Server side: base44/shared/bookCap.js.
// Keep the two copies in step (base44/shared/bookCap.test.js checks them).

export function monthlyBookLimit(plan) {
  if (!plan) return null;
  const raw = plan.monthly_book_limit;
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function capScope(plan) {
  return plan && plan.cap_scope === "family" ? "family" : "user";
}

export function booksLabel(plan) {
  const limit = monthlyBookLimit(plan);
  if (!limit) return "Unlimited books";
  return capScope(plan) === "family"
    ? `${limit} books a month, shared by the family`
    : `${limit} books a month`;
}

// The one-time top-up checkout for the plan a capped member is offered.
export function topUpCheckoutHref(planId) {
  return `/Checkout?topup=${encodeURIComponent(planId)}`;
}
