// The monthly book cap: how many distinct books a subscriber's account may open
// in full each calendar month. Pure helpers only, shared by the entitlement
// check (readCap.ts), create-checkout and payments-webhook, and mirrored for the
// plan cards by src/lib/bookCap.js. Keep the two copies in step.
//
// Months are calendar months in UTC, so a cap resets at 00:00 UTC on the 1st.

// A plan's cap, from its own record: monthly_book_limit is a positive whole
// number, and null (or empty) means the plan is unlimited.
export function monthlyBookLimit(plan) {
  if (!plan) return null;
  const raw = plan.monthly_book_limit;
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Who the cap is counted against: each signed-in user ("user"), or the whole
// family account that owns the subscription ("family").
export function capScope(plan) {
  return plan && plan.cap_scope === "family" ? "family" : "user";
}

// The card line for a paid tier: "100 books a month", "200 books a month,
// shared by the family", or "Unlimited books".
export function booksLabel(plan) {
  const limit = monthlyBookLimit(plan);
  if (!limit) return "Unlimited books";
  return capScope(plan) === "family"
    ? `${limit} books a month, shared by the family`
    : `${limit} books a month`;
}

const pad = (n) => String(n).padStart(2, "0");

export function monthKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

function monthParts(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
  if (!m) throw new Error(`bad month key: ${month}`);
  return { year: Number(m[1]), monthIndex: Number(m[2]) - 1 };
}

// The first instant of the next month: when the count resets.
export function monthResetsAt(month) {
  const { year, monthIndex } = monthParts(month);
  return new Date(Date.UTC(year, monthIndex + 1, 1)).toISOString();
}

// The last millisecond of the month, stored as a top-up's unlimited_until.
export function monthEndsAt(month) {
  const { year, monthIndex } = monthParts(month);
  return new Date(Date.UTC(year, monthIndex + 1, 1) - 1).toISOString();
}

export function monthName(month) {
  const { year, monthIndex } = monthParts(month);
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
}

// The account a read is counted against. Child profiles have no login of their
// own and read under the parent's sign-in, so they already land on the owner's
// account; ownerUserId is the user who holds the subscription.
export function capAccountKey(scope, ownerUserId) {
  return `${scope === "family" ? "family" : "user"}:${ownerUserId}`;
}

// One BookMonthlyRead row per account, month and book.
export function readSlotKey(accountKey, month, bookId) {
  return `${accountKey}|${month}|${bookId}`;
}

// The distinct books of one account's month, in the order they were first
// opened (created_date, then id, so every caller sees the same order), and the
// first `limit` of them, which are the ones admitted. Two requests that race
// past the pre-check both write their row and then both read this same order,
// so exactly the first `limit` books win and the later writer backs out.
export function admittedBooks(rows, limit) {
  const sorted = [...(rows || [])].sort((a, b) => {
    const ta = new Date(a.created_date || 0).getTime();
    const tb = new Date(b.created_date || 0).getTime();
    if (ta !== tb) return ta - tb;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  const order = [];
  const seen = new Set();
  for (const row of sorted) {
    const id = String(row.book_id || "");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    order.push(id);
  }
  const admitted = new Set(limit ? order.slice(0, limit) : order);
  return { order, admitted, used: Math.min(order.length, limit || order.length) };
}

// A paid one-time top-up that lifts the cap until the end of its month.
export function activeTopUp(topUps, month, now = new Date()) {
  const at = new Date(now).getTime();
  return (
    (topUps || []).find(
      (t) => t.month === month && new Date(t.unlimited_until || 0).getTime() >= at
    ) || null
  );
}

// The Plans id inside a membership purchase key ("plan:<id>:<term>[:inr]").
export function planIdFromPurchaseKey(key) {
  const parts = String(key || "").split(":");
  return parts[0] === "plan" && parts[1] ? parts[1] : null;
}

// The one-time top-up purchase key: "topup:<Plans id>:<YYYY-MM>".
export function topUpPurchaseKey(planId, month) {
  return `topup:${planId}:${month}`;
}

export function parseTopUpPurchaseKey(key) {
  const m = /^topup:([^:]+):(\d{4}-\d{2})$/.exec(String(key || ""));
  return m ? { planId: m[1], month: m[2] } : null;
}

// "Reader (monthly)" from a purchase name matches the "Reader" record.
export function planNameMatches(storedName, recordName) {
  const clean = (s) =>
    String(s || "")
      .replace(/\s*\(.*\)\s*$/, "")
      .trim()
      .toLowerCase();
  return !!clean(storedName) && clean(storedName) === clean(recordName);
}

// What the reader and the book page are told at the cap: the counts, when they
// reset, and what is on offer. `upgradePlan` is the record named by the capped
// plan's upgrade_to_plan; a plan that is not active is never offered, so a
// hidden tier can neither show nor sell.
export function capOffer({ plan, upgradePlan, month, used, limit }) {
  const live = upgradePlan && upgradePlan.is_active !== false ? upgradePlan : null;
  const priced = (n) => {
    const v = Number(n);
    return Number.isFinite(v) && v > 0 ? v : null;
  };
  const upgrade =
    live && (priced(live.monthly_usd) || priced(live.yearly_usd))
      ? {
          planId: live.id,
          name: String(live.name || ""),
          monthlyUsd: priced(live.monthly_usd),
          yearlyUsd: priced(live.yearly_usd),
          booksLabel: booksLabel(live),
        }
      : null;
  const topUpPrice = live ? priced(live.month_topup_usd) : null;
  const topUp =
    plan && plan.offers_month_topup === true && topUpPrice
      ? {
          planId: live.id,
          name: String(live.name || ""),
          amountUsd: topUpPrice,
          until: monthEndsAt(month),
          monthName: monthName(month),
        }
      : null;
  return {
    planId: plan ? plan.id : null,
    planName: plan ? String(plan.name || "") : "",
    scope: capScope(plan),
    limit,
    used,
    month,
    resetsAt: monthResetsAt(month),
    upgrade,
    topUp,
  };
}
