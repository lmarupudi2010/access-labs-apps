// The monthly book cap, enforced on the server. checkBookAccess calls
// readCapCheck whenever a book opens through a membership (ClubMember or
// UserSubscription); purchases, codes, passes and free books never reach it.
//
// Storage (service role only):
//   BookMonthlyRead  one row per account, month and book (slot_key). The count
//                    is the number of distinct book_id values for the account's
//                    month, so re-opening a book never counts twice.
//   BookCapTopUp     a paid one-time top-up: account, month, unlimited_until.

import {
  activeTopUp,
  admittedBooks,
  capAccountKey,
  capOffer,
  capScope,
  monthKey,
  monthlyBookLimit,
  planIdFromPurchaseKey,
  planNameMatches,
  readSlotKey,
} from "./bookCap.js";
import { isLiveMembershipRow } from "./membershipLifecycle.js";

async function planRecord(db, id) {
  if (!id) return null;
  try {
    return (await db.entities.Plans.get(String(id))) || null;
  } catch {
    return null;
  }
}

// The Plans record behind a user's membership, or null when none can be tied to
// one (a gift or anything else predating plan ids),
// which leaves the member uncapped.
export async function subscriberPlan(db, user) {
  if (!user || !user.id) return null;
  let subs = [];
  try {
    subs = (await db.entities.UserSubscription.filter({ userId: user.id, status: "active" })) || [];
  } catch {
    subs = [];
  }
  for (const s of subs) {
    const plan = await planRecord(db, s.planId);
    if (plan) return plan;
  }
  // The newest paid membership purchase names its plan in its key.
  const email = String(user.email || "").toLowerCase();
  try {
    const mine = [
      ...((await db.entities.Base44Purchase.filter({ appUserId: user.id, status: "paid" })) || []),
      ...(email
        ? (await db.entities.Base44Purchase.filter({ buyerEmail: user.email, status: "paid" })) || []
        : []),
    ]
      .filter((p) => planIdFromPurchaseKey(p.productId))
      .sort((a, b) => new Date(b.paidAt || b.created_date || 0).getTime() - new Date(a.paidAt || a.created_date || 0).getTime());
    for (const p of mine) {
      const plan = await planRecord(db, planIdFromPurchaseKey(p.productId));
      if (plan) return plan;
    }
  } catch {
    /* fall through to the name match */
  }
  // Last resort: the plan name the webhook copied onto the membership.
  try {
    const names = subs.map((s) => s.planName);
    if (email) {
      const club = (await db.entities.ClubMember.filter({ user_email: user.email, status: "active" })) || [];
      names.push(...club.filter((c) => isLiveMembershipRow(c)).map((c) => c.plan));
    }
    const wanted = names.filter(Boolean);
    if (!wanted.length) return null;
    const plans = (await db.entities.Plans.list("sort_order", 50)) || [];
    const rows = Array.isArray(plans) ? plans : plans.items || [];
    return rows.find((p) => wanted.some((n) => planNameMatches(n, p.name))) || null;
  } catch {
    return null;
  }
}

// The account a capped plan counts against. Today a membership belongs to the
// one login that bought it, and child profiles read under that login, so the
// owner is the signed-in user for both scopes; a household with several logins
// would resolve its owner here.
export function capAccountFor(user, plan) {
  const scope = capScope(plan);
  return { scope, ownerUserId: String(user.id), key: capAccountKey(scope, user.id) };
}

async function monthRows(db, accountKey, month) {
  return (await db.entities.BookMonthlyRead.filter({ account_key: accountKey, month }, "created_date", 5000)) || [];
}

// mode "count": open the book, writing its row if this is its first open this
// month. mode "peek": answer the same question without writing anything.
// mode "opened": allow only a book already opened this month, writing nothing.
// Returns { capped: false } for an uncapped plan or an active top-up, otherwise
// { capped: true, allowed, info } where info is the capOffer shape.
export async function readCapCheck(base44, user, bookId, { mode = "count" } = {}) {
  const db = base44.asServiceRole || base44;
  const plan = await subscriberPlan(db, user);
  const limit = monthlyBookLimit(plan);
  if (!limit) return { capped: false };

  const account = capAccountFor(user, plan);
  const month = monthKey();
  const topUps = (await db.entities.BookCapTopUp.filter({ account_key: account.key, month }).catch(() => [])) || [];
  if (activeTopUp(topUps, month)) return { capped: false, topUp: true };

  const upgradePlan = await planRecord(db, plan.upgrade_to_plan);
  // `opened`: the book already holds one of this month's places.
  const offer = (used, opened) => ({ ...capOffer({ plan, upgradePlan, month, used, limit }), opened });

  const slot = readSlotKey(account.key, month, bookId);
  let rows = await monthRows(db, account.key, month);
  let { admitted, used } = admittedBooks(rows, limit);
  if (admitted.has(String(bookId))) return { capped: true, allowed: true, info: offer(used, true) };
  if (mode === "opened") return { capped: true, allowed: false, notOpened: true, info: offer(used, false) };
  if (used >= limit) return { capped: true, allowed: false, info: offer(used, false) };
  if (mode === "peek") return { capped: true, allowed: true, info: offer(used, false) };

  const mine = await db.entities.BookMonthlyRead.create({
    account_key: account.key,
    owner_user_id: account.ownerUserId,
    reader_user_id: String(user.id),
    scope: account.scope,
    month,
    book_id: String(bookId),
    slot_key: slot,
    plan_id: plan.id,
  });
  // Re-read after the write: the order of first opens decides who is admitted
  // when several books were opened at once.
  rows = await monthRows(db, account.key, month);
  ({ admitted, used } = admittedBooks(rows, limit));
  if (admitted.has(String(bookId))) {
    // Two writers of the same book: keep the first row only.
    const dupes = rows
      .filter((r) => r.slot_key === slot)
      .sort((a, b) => new Date(a.created_date || 0).getTime() - new Date(b.created_date || 0).getTime() || String(a.id).localeCompare(String(b.id)))
      .slice(1);
    for (const d of dupes) await db.entities.BookMonthlyRead.delete(d.id).catch(() => {});
    return { capped: true, allowed: true, info: offer(used, true) };
  }
  await db.entities.BookMonthlyRead.delete(mine.id).catch(() => {});
  return { capped: true, allowed: false, info: offer(used, false) };
}
