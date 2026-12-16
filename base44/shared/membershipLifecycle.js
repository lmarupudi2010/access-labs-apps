// What happens to a membership after it is bought: cancelled, ended, paused, resumed,
// renewed, or simply never paid for. Every function takes a service-role `db` and is
// idempotent, so a repeated Wix delivery, a workflow retry or the hourly sweep can all
// run the same step safely.
//
// When access ends
//   · Auto-renewal turned off (cancelMembership, or the buyer in Wix): access runs to the END
//     OF THE PAID PERIOD. Wix reports that date; it is stored as currentPeriodEnd on the
//     UserSubscription and ClubMember rows, and the read-side checks stop honouring the row
//     once it passes. The Wix "ended" event and the hourly sweep then switch the rows off.
//   · Cancelled immediately, expired, or paused: access ends NOW. A pause is reversible.
// Nothing here deletes a record. Purchases keep their rows and only gain a stamp.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const ABANDONED_AFTER_MS = DAY;
// An "ended" event can land a little before the stored period end; inside this window the
// event is the period end arriving, not an early cancellation to hold back.
export const END_EVENT_TOLERANCE_MS = 6 * HOUR;

const TERM_DAYS = { monthly: 31, six_month: 186, yearly: 366 };
const RENEWAL_GRACE_DAYS = 10;

// Pending rows the sweep must leave exactly as they are, matched by id prefix, until the
// date given. Record 133's $14.99 row is kept for a Wix check while its code-access
// entitlement runs (to 18 Dec 2026, 8:54 PM CST); the exemption lasts to the end of that day.
export const EXPIRY_EXEMPT = [{ idPrefix: "6b1d7363", until: "2026-12-19T06:00:00.000Z" }];

export function isExemptFromExpiry(purchase, now = Date.now()) {
  const id = String(purchase?.id || "");
  return EXPIRY_EXEMPT.some((e) => id.startsWith(e.idPrefix) && now < Date.parse(e.until));
}

export const rowsOf = (result) => (Array.isArray(result) ? result : result?.items || []);

const stamp = (value) => {
  const t = value ? Date.parse(value) : NaN;
  return Number.isFinite(t) ? t : NaN;
};

// A membership row grants access only while its status is active and any scheduled end
// has not passed. An end date that cannot be read never locks a paying member out.
export function isLiveMembershipRow(row, now = Date.now()) {
  if (!row || row.status !== "active") return false;
  const end = stamp(row.currentPeriodEnd);
  return !Number.isFinite(end) || end >= now;
}

const nowIso = (now) => new Date(now).toISOString();

async function ownerEmailOf(db, userId, fallback) {
  if (userId) {
    try {
      const owner = await db.entities.User.get(userId);
      if (owner?.email) return String(owner.email);
    } catch {
      /* fall through to the purchase's own email */
    }
  }
  return fallback ? String(fallback) : "";
}

async function clubRowsFor(db, email) {
  if (!email) return [];
  const exact = rowsOf(await db.entities.ClubMember.filter({ user_email: email }).catch(() => []));
  const lower = email.toLowerCase();
  const more = lower !== email ? rowsOf(await db.entities.ClubMember.filter({ user_email: lower }).catch(() => [])) : [];
  return [...exact, ...more].filter((row, i, all) => all.findIndex((x) => x.id === row.id) === i);
}

// The subscriptions behind a Wix subscription id. A row written before the id was stored is
// found through the purchase instead: the buyer's account, with no subscription id yet.
async function subscriptionsFor(db, subscriptionId) {
  const direct = rowsOf(await db.entities.UserSubscription.filter({ subscriptionId }));
  const purchases = rowsOf(await db.entities.Base44Purchase.filter({ subscriptionId }));
  if (direct.length) return { subs: direct, purchases };
  const purchase = purchases[0];
  if (!purchase) return { subs: [], purchases };
  let userId = purchase.appUserId || null;
  if (!userId && purchase.buyerEmail) {
    const users = rowsOf(await db.entities.User.filter({ email: purchase.buyerEmail }).catch(() => []));
    userId = users[0]?.id || null;
  }
  if (!userId) return { subs: [], purchases };
  const mine = rowsOf(await db.entities.UserSubscription.filter({ userId }));
  return { subs: mine.filter((s) => s.status === "active" && !s.subscriptionId), purchases };
}

// True when the account still holds some other live membership, in which case the club
// membership (one row per email) must stay on.
async function hasOtherLiveSubscription(db, userId, exceptIds, now) {
  if (!userId) return false;
  const active = rowsOf(await db.entities.UserSubscription.filter({ userId, status: "active" }).catch(() => []));
  return active.some((s) => !exceptIds.has(s.id) && isLiveMembershipRow(s, now));
}

async function setClubStatus(db, email, status, now, extra = {}) {
  const rows = await clubRowsFor(db, email);
  let changed = 0;
  for (const row of rows) {
    const patch = { status, last_checked: nowIso(now), ...extra };
    const same =
      row.status === status && Object.entries(extra).every(([k, v]) => (row[k] ?? null) === (v ?? null));
    if (same) continue;
    await db.entities.ClubMember.update(row.id, patch);
    changed += 1;
  }
  return { rows: rows.length, changed };
}

// Access ends now. `kind` is "canceled" (cancelled or ended: final) or "paused" (reversible).
// An end event arriving while a period-end cancellation is still running is held back until
// that period ends, so a soft cancel never cuts a paid month short. `force` (the member's own
// "cancel now") skips that hold.
export async function endMembership(db, { subscriptionId, kind = "canceled", force = false, now = Date.now() }) {
  const { subs, purchases } = await subscriptionsFor(db, subscriptionId);
  const result = { found: subs.length > 0 || purchases.length > 0, subscriptions: 0, clubRows: 0, deferred: 0 };
  if (!result.found) return result;

  const pausing = kind === "paused";
  const touched = new Set();
  let userId = null;
  let email = "";

  for (const sub of subs) {
    userId = userId || sub.userId;
    const end = stamp(sub.currentPeriodEnd);
    const holdBack =
      !pausing &&
      !force &&
      sub.status === "active" &&
      sub.cancelRequestedAt &&
      Number.isFinite(end) &&
      end > now + END_EVENT_TOLERANCE_MS;
    if (holdBack) {
      result.deferred += 1;
      continue;
    }
    if (!pausing && (sub.status === "expired" || sub.status === "cancelled")) {
      touched.add(sub.id);
      continue;
    }
    if (pausing && sub.status !== "active") continue;
    await db.entities.UserSubscription.update(sub.id, {
      status: pausing ? "paused" : "expired",
      endedAt: nowIso(now),
      endReason: pausing ? "paused" : kind,
    });
    touched.add(sub.id);
    result.subscriptions += 1;
  }

  if (!pausing) {
    // A payment that was held waiting for an account is no longer claimable once the
    // subscription behind it has ended; the row stays, marked cancelled.
    for (const purchase of purchases) {
      if (purchase.status === "awaiting_account") {
        await db.entities.Base44Purchase.update(purchase.id, {
          status: "canceled",
          canceledAt: nowIso(now),
          description: "Subscription ended before the buyer signed in; not granted.",
        });
      } else if (purchase.status === "paid" && !purchase.canceledAt && result.deferred === 0) {
        await db.entities.Base44Purchase.update(purchase.id, { canceledAt: nowIso(now) });
      }
    }
  }

  if (touched.size) {
    const purchase = purchases[0];
    email = await ownerEmailOf(db, userId, purchase?.buyerEmail);
    const keep = await hasOtherLiveSubscription(db, userId, touched, now);
    if (!keep) {
      const club = await setClubStatus(db, email, "inactive", now);
      result.clubRows = club.changed;
    }
  }
  return result;
}

// A paused subscription that Wix has resumed gets its access back, and only that: a
// membership that was cancelled or ended stays ended.
export async function resumeMembership(db, { subscriptionId, now = Date.now() }) {
  const { subs, purchases } = await subscriptionsFor(db, subscriptionId);
  const paused = subs.filter((s) => s.status === "paused");
  const result = { found: subs.length > 0, subscriptions: 0, clubRows: 0 };
  for (const sub of paused) {
    await db.entities.UserSubscription.update(sub.id, { status: "active", endedAt: null, endReason: null });
    result.subscriptions += 1;
    const email = await ownerEmailOf(db, sub.userId, purchases[0]?.buyerEmail);
    const club = await setClubStatus(db, email, "active", now);
    result.clubRows += club.changed;
  }
  return result;
}

// Auto-renewal is off and Wix says when the paid period ends: keep access until then.
export async function scheduleMembershipEnd(db, { subscriptionId, endsAt, now = Date.now() }) {
  const end = stamp(endsAt);
  const { subs, purchases } = await subscriptionsFor(db, subscriptionId);
  const result = { found: subs.length > 0, subscriptions: 0, clubRows: 0 };
  for (const sub of subs) {
    if (sub.status !== "active") continue;
    const patch = { cancelRequestedAt: nowIso(now) };
    if (Number.isFinite(end)) patch.currentPeriodEnd = new Date(end).toISOString();
    await db.entities.UserSubscription.update(sub.id, patch);
    result.subscriptions += 1;
    if (Number.isFinite(end)) {
      const email = await ownerEmailOf(db, sub.userId, purchases[0]?.buyerEmail);
      const club = await setClubStatus(db, email, "active", now, { currentPeriodEnd: new Date(end).toISOString() });
      result.clubRows += club.changed;
    }
  }
  return result;
}

// Renewal tracking. A payment seen for a subscription moves lastPaidAt forward (never back,
// so the order webhook and the payment workflow can both report it). A payment made after
// auto-renewal was switched off proves billing carried on, so the scheduled end is lifted.
// Informational only: a missing renewal never ends a membership here.
export async function recordSubscriptionPayment(db, { subscriptionId, paidAt, orderId = null, now = Date.now() }) {
  if (!subscriptionId) return { found: false, updated: 0 };
  const paid = stamp(paidAt);
  const at = Number.isFinite(paid) ? paid : now;
  const subs = rowsOf(await db.entities.UserSubscription.filter({ subscriptionId }));
  let updated = 0;
  for (const sub of subs) {
    if (sub.status === "expired" || sub.status === "cancelled") continue;
    const last = stamp(sub.lastPaidAt);
    const patch = {};
    if (!Number.isFinite(last) || at > last) {
      patch.lastPaidAt = new Date(at).toISOString();
      if (orderId) patch.lastOrderId = String(orderId);
    }
    const requested = stamp(sub.cancelRequestedAt);
    if (Number.isFinite(requested) && at > requested && sub.currentPeriodEnd) {
      patch.currentPeriodEnd = null;
      patch.cancelRequestedAt = null;
      const email = await ownerEmailOf(db, sub.userId, "");
      await setClubStatus(db, email, "active", now, { currentPeriodEnd: null });
    }
    if (Object.keys(patch).length) {
      await db.entities.UserSubscription.update(sub.id, patch);
      updated += 1;
    }
  }
  return { found: subs.length > 0, updated };
}

// The hourly safety net. Switches off every membership whose scheduled period end has
// passed, even if Wix's "ended" event never arrived.
export async function expireEndedMemberships(db, { now = Date.now(), dryRun = false } = {}) {
  const active = rowsOf(await db.entities.UserSubscription.filter({ status: "active" }, "created_date", 1000));
  const due = active.filter((s) => {
    const end = stamp(s.currentPeriodEnd);
    return Number.isFinite(end) && end < now;
  });
  const ended = [];
  for (const sub of due) {
    ended.push({ id: sub.id, userId: sub.userId, subscriptionId: sub.subscriptionId || null, endedOn: sub.currentPeriodEnd });
    if (dryRun) continue;
    if (sub.subscriptionId) {
      await endMembership(db, { subscriptionId: sub.subscriptionId, kind: "period_end", now });
    } else {
      await db.entities.UserSubscription.update(sub.id, {
        status: "expired",
        endedAt: nowIso(now),
        endReason: "period_end",
      });
      const email = await ownerEmailOf(db, sub.userId, "");
      if (!(await hasOtherLiveSubscription(db, sub.userId, new Set([sub.id]), now))) {
        await setClubStatus(db, email, "inactive", now);
      }
    }
  }

  // A club row carrying its own passed end date with no subscription row to drive it.
  const clubActive = rowsOf(await db.entities.ClubMember.filter({ status: "active" }, "created_date", 1000));
  const clubDue = clubActive.filter((c) => {
    const end = stamp(c.currentPeriodEnd);
    return Number.isFinite(end) && end < now;
  });
  for (const row of clubDue) {
    ended.push({ clubMemberId: row.id, endedOn: row.currentPeriodEnd });
    if (!dryRun) await db.entities.ClubMember.update(row.id, { status: "inactive", last_checked: nowIso(now) });
  }
  return { dryRun, ended };
}

// Checkouts that were started and never paid stay as records, marked expired once a day
// has passed. Expired is not terminal: a payment that still lands on the row fulfils it.
export async function expireAbandonedPurchases(db, { now = Date.now(), dryRun = false, olderThanMs = ABANDONED_AFTER_MS } = {}) {
  const pending = rowsOf(await db.entities.Base44Purchase.filter({ status: "pending" }, "created_date", 1000));
  const stale = pending.filter((p) => {
    const created = stamp(p.created_date);
    return Number.isFinite(created) && now - created >= olderThanMs && !p.orderId && !isExemptFromExpiry(p, now);
  });
  const marked = [];
  for (const purchase of stale) {
    marked.push({ id: purchase.id, productId: purchase.productId, created: purchase.created_date });
    if (dryRun) continue;
    await db.entities.Base44Purchase.update(purchase.id, {
      status: "expired",
      expiredAt: nowIso(now),
      description: "Checkout abandoned: no payment within 24 hours. Kept for the record.",
    });
  }
  return { dryRun, considered: pending.length, expired: marked };
}

// Report only: active subscriptions whose last seen payment is older than a billing term
// plus a grace period, and payments held waiting for an account. Nothing here changes
// access; it tells the owner where to look in Wix.
export async function membershipHealthReport(db, { now = Date.now() } = {}) {
  const active = rowsOf(await db.entities.UserSubscription.filter({ status: "active" }, "created_date", 1000));
  const purchases = rowsOf(await db.entities.Base44Purchase.filter({ status: "paid" }, "-created_date", 1000));
  const termOf = (sub) => {
    const match = purchases.find((p) => sub.subscriptionId && p.subscriptionId === sub.subscriptionId);
    const parts = String(match?.productId || "").split(":");
    return { term: parts[0] === "plan" ? parts[2] : null, paidAt: match?.paidAt || null };
  };
  const stale = [];
  for (const sub of active) {
    const { term, paidAt } = termOf(sub);
    const days = TERM_DAYS[term];
    if (!days) continue;
    const anchor = stamp(sub.lastPaidAt) || stamp(paidAt) || stamp(sub.startedDate);
    if (!Number.isFinite(anchor)) continue;
    if (now - anchor > (days + RENEWAL_GRACE_DAYS) * DAY) {
      stale.push({ id: sub.id, userId: sub.userId, subscriptionId: sub.subscriptionId || null, lastPaidAt: new Date(anchor).toISOString(), term });
    }
  }
  const awaiting = rowsOf(await db.entities.Base44Purchase.filter({ status: "awaiting_account" }, "created_date", 200)).map((p) => ({
    id: p.id,
    productId: p.productId,
    buyerEmail: p.buyerEmail || null,
    paidAt: p.paidAt || null,
  }));
  return { staleRenewals: stale, awaitingAccount: awaiting };
}
