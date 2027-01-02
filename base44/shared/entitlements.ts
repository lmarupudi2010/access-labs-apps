// Shared entitlement check used by verifyBookAccess and getBookReaderContent.
// `base44` is a user-scoped client (createClientFromRequest). `user` may be null (guest).
// BookEntitlement / UserSubscription reads are RLS-scoped to the user, so a guest
// (no user.id) naturally gets no records.
// A membership row unlocks only while its plan is a current paid plan
// (currentPlans.js), so rows left on a retired plan grant nothing.

import { readCapCheck } from "./readCap.ts";
import { isCurrentPlan, loadCurrentPlanNames } from "./currentPlans.js";
import { isLiveMembershipRow } from "./membershipLifecycle.js";
import { readAlongGateApplies } from "./coloringAccess.js";

const plansClient = (base44) => base44.asServiceRole ?? base44;

// A free-week pass, looked up by its random key. It is the only thing an
// anonymous scanner holds, so it is checked here with the service role (the
// entity takes no client reads) and only a live pass for this book comes back.
async function guestPassFor(base44, token, bookId) {
  if (!token) return null;
  try {
    const db = base44.asServiceRole || base44;
    const rows = await db.entities.BookGuestPass.filter({ passToken: token }, null, 1);
    const pass = (rows || [])[0] || null;
    if (!pass) return null;
    const end = new Date(pass.expiresAt || 0).getTime();
    if (!Number.isFinite(end) || end <= Date.now()) return null;
    if (pass.bookId && String(pass.bookId) !== String(bookId)) return null;
    return pass;
  } catch {
    return null;
  }
}

// A membership grant passes through the plan's monthly book cap. Past the cap
// the book is refused with reason "book_limit_reached" and the cap details
// (counts, reset date, the upgrade and top-up on offer). options.readCap is
// "count" (default: a full open is recorded), "peek" (verifyBookAccess: answer
// without recording) or "opened" (previews and size estimates: only a book
// already opened this month, recording nothing). A failure reading the cap
// leaves the member's access as it was.
const READ_CAP_MODES = ["count", "peek", "opened"];

async function withReadCap(base44, user, book, options, granted) {
  let cap;
  try {
    const mode = options && READ_CAP_MODES.includes(options.readCap) ? options.readCap : "count";
    cap = await readCapCheck(base44, user, book.id, { mode });
  } catch (error) {
    console.error("checkBookAccess: read cap check failed", error);
    return granted;
  }
  if (!cap.capped) return granted;
  if (cap.allowed) return { ...granted, readCap: cap.info };
  return {
    hasAccess: false,
    accessType: granted.accessType,
    reason: cap.notOpened ? "not_opened_this_month" : "book_limit_reached",
    book,
    readCap: cap.info,
  };
}

export async function checkBookAccess(base44, user, bookId, options = {}) {
  const allowUnpublishedPreview = options && options.allowUnpublishedPreview === true;
  // The admin "view as visitor" preview: the owner's own unlock is skipped so the page
  // renders exactly as a customer sees it. A caller can only hide its own admin access.
  const previewVisitor = options && options.previewVisitor === true;
  let book;
  try {
    book = await base44.entities.Book.get(bookId);
  } catch {
    return { hasAccess: false, accessType: null, reason: "not_found", book: null };
  }
  if (!book) {
    return { hasAccess: false, accessType: null, reason: "not_found", book: null };
  }
  // Admins have unrestricted access to all books, published or not.
  if (!previewVisitor && user && user.role === "admin") {
    return { hasAccess: true, accessType: "admin", reason: "admin_access", book };
  }
  // A book that is not published must not have its record attached to a denied
  // result: callers return it to anonymous callers, which would disclose
  // pre-release metadata. Denied reads of a non-public book carry no book.
  if (!book.isPublished && !allowUnpublishedPreview) {
    return { hasAccess: false, accessType: null, reason: "not_found", book: null };
  }
  // `forFiles` asks about the book's own files (its complete PDF and editions),
  // not the online reader, so a title whose reader is switched off still opens
  // its files to the people who bought it. Coloring books have no read-along,
  // so this reader switch never applies to them: membership, purchase and
  // entitlement still decide whether the PDF opens.
  if (readAlongGateApplies(book, options)) {
    return { hasAccess: false, accessType: null, reason: "read_along_disabled", book };
  }
  // Free books are open to everyone, including guests.
  if (book.isFree) {
    return { hasAccess: true, accessType: "free", reason: "free_book", book };
  }
  // A free-week pass opens a published, read-along book for the life of the
  // pass, with or without an account. It is a trial, not a purchase: it never
  // writes an entitlement and nothing about downloads or paid files reads it.
  const passToken = String((options && options.guestPassToken) || "").trim();
  if (passToken) {
    const pass = await guestPassFor(base44, passToken, bookId);
    if (pass) {
      return {
        hasAccess: true,
        accessType: "guest_pass",
        reason: "guest_pass_active",
        book,
        guestPass: pass,
      };
    }
  }
  // Non-free books require an authenticated user.
  if (!user) {
    return { hasAccess: false, accessType: null, reason: "auth_required", book };
  }
  // (b) A direct book purchase bought before the store moved to Base44 Payments (Gumroad key).
  try {
    const purchases = await base44.entities.BookPurchase.filter({
      user_email: user.email,
      book_id: bookId,
      status: "active",
    });
    if (purchases && purchases.length > 0) {
      return { hasAccess: true, accessType: "purchase", reason: "book_purchase_key", book };
    }
  } catch {
    /* ignore — treat as no book purchase */
  }
  // (c) Active purchase entitlement for this book. A code-granted "try" entitlement
  // carries an accessExpiration, and once that day passes it no longer opens the book.
  try {
    const entitlements = await base44.entities.BookEntitlement.filter({
      userId: user.id,
      bookId,
      status: "active",
    });
    const nowMs = Date.now();
    const usable = (entitlements || []).some(
      (e) => !e.accessExpiration || new Date(e.accessExpiration).getTime() >= nowMs
    );
    if (usable) {
      return { hasAccess: true, accessType: "purchase", reason: "active_entitlement", book };
    }
  } catch {
    /* ignore — treat as no entitlement */
  }
  // (c2) A code that grants every book. The entitlements a code writes at
  // redemption are a snapshot of the catalogue at that moment, so a title
  // published afterwards — or a second edition of a story — would stay locked
  // for a reader who redeemed before it appeared. An active code grant
  // therefore opens any published, read-along book for as long as it runs.
  try {
    const grants = await base44.entities.BookEntitlement.filter({
      userId: user.id,
      status: "active",
    });
    const nowMs = Date.now();
    const liveCodeIds = Array.from(
      new Set(
        (grants || [])
          .filter((e) => !e.accessExpiration || new Date(e.accessExpiration).getTime() >= nowMs)
          .map((e) => String(e.purchaseId || ""))
          .filter((p) => p.startsWith("code:"))
          .map((p) => p.slice(5))
          .filter(Boolean)
      )
    );
    if (liveCodeIds.length > 0) {
      // The code itself is admin-only data, read here with the service role.
      const codesDb = base44.asServiceRole || base44;
      const codes = await codesDb.entities.AccessCode.filter({ id: { $in: liveCodeIds } }, null, 20);
      const opensEveryBook = (codes || []).some((c) => (c.grants || "all_books") === "all_books");
      if (opensEveryBook) {
        return { hasAccess: true, accessType: "purchase", reason: "code_all_books", book };
      }
    }
  } catch {
    /* ignore — treat as no all-books code grant */
  }
  // (f) A paid Base44 Payments purchase of this book — the app's own checkout stores it as
  // productId "book:<id>" and the payments webhook marks it paid. Read with the service role
  // because a purchase made before the buyer signed in is invisible through their own
  // row-level security: that email match is what lets it unlock once they sign in. Only a
  // boolean leaves this function.
  try {
    const purchasesDb = base44.asServiceRole || base44;
    const email = String(user.email || "").toLowerCase();
    const productId = `book:${bookId}`;
    const byUser = await purchasesDb.entities.Base44Purchase.filter({
      productId,
      status: "paid",
      appUserId: user.id,
    });
    let owned = (byUser || []).some((p) => p.appUserId === user.id);
    if (!owned && email) {
      const byEmail = await purchasesDb.entities.Base44Purchase.filter({
        productId,
        status: "paid",
        buyerEmail: user.email,
      });
      const byLower = email === String(user.email || "")
        ? []
        : await purchasesDb.entities.Base44Purchase.filter({
            productId,
            status: "paid",
            buyerEmail: email,
          });
      owned = [...(byEmail || []), ...byLower].some(
        (p) => String(p.buyerEmail || "").toLowerCase() === email
      );
    }
    if (owned) {
      return { hasAccess: true, accessType: "purchase", reason: "paid_book_purchase", book };
    }
  } catch {
    /* ignore — treat as no paid purchase */
  }
  // (a) Active membership — written by the payments webhook when a Base44
  // Payments subscription is paid, so a member unlocks with no key to enter.
  // Checked after the purchases above, so a book the member owns outright never
  // counts against the plan's monthly cap. Skipped while previewing as a
  // visitor, so the membership lock stays visible.
  if (!previewVisitor) {
    let isMember = false;
    try {
      const [clubRows, plans] = await Promise.all([
        base44.entities.ClubMember.filter({ user_email: user.email, status: "active" }),
        loadCurrentPlanNames(plansClient(base44)),
      ]);
      isMember = (clubRows || []).some((c) => isLiveMembershipRow(c) && isCurrentPlan(c.plan, plans));
    } catch {
      /* ignore — treat as no Club membership */
    }
    if (isMember) {
      return await withReadCap(base44, user, book, options, {
        hasAccess: true,
        accessType: "club",
        reason: "active_club",
        book,
      });
    }
  }
  // (d) Active subscription, only if the book is subscription-eligible.
  if (book.subscriptionEligible !== false) {
    let hasActive = false;
    try {
      const [subs, plans] = await Promise.all([
        base44.entities.UserSubscription.filter({ userId: user.id, status: "active" }),
        loadCurrentPlanNames(plansClient(base44)),
      ]);
      const now = new Date();
      hasActive = (subs || []).some(
        (s) => (!s.currentPeriodEnd || new Date(s.currentPeriodEnd) >= now) && isCurrentPlan(s.planName, plans)
      );
    } catch {
      /* ignore */
    }
    if (hasActive) {
      return await withReadCap(base44, user, book, options, {
        hasAccess: true,
        accessType: "subscription",
        reason: "active_subscription",
        book,
      });
    }
    // (e) Expired / cancelled subscription -> renewal prompt (progress preserved).
    try {
      const allSubs = await base44.entities.UserSubscription.filter({ userId: user.id });
      const now = new Date();
      const hasExpired = (allSubs || []).some(
        (s) =>
          s.status === "expired" ||
          s.status === "cancelled" ||
          s.status === "paused" ||
          (s.currentPeriodEnd && new Date(s.currentPeriodEnd) < now)
      );
      if (hasExpired) {
        return { hasAccess: false, accessType: "subscription", reason: "subscription_expired", book };
      }
    } catch {
      /* ignore */
    }
  }
  return { hasAccess: false, accessType: null, reason: "no_entitlement", book };
}

// ── Review eligibility ───────────────────────────────────────────────────────────
// Which verified-access records a reader holds, returned as plain labels. The review
// gate uses this: only a verified reader may post a review, and the `is_verified` flag
// on the saved review is set from this evidence, never from anything the browser sends.
// Pass `base44.asServiceRole` (the checks are scoped by the caller's own id and email,
// and only labels leave this function) together with the signed-in user.
export async function reviewerEvidence(base44, user) {
  const evidence = [];
  if (!user) return evidence;

  // The trusted owner keeps a way to post a review themselves.
  if (user.role === "admin") evidence.push("admin");

  const email = String(user.email || "").toLowerCase();

  // (a) Active membership — written by the payments webhook on a paid
  // Base44 Payments subscription.
  try {
    const [club, plans] = await Promise.all([
      base44.entities.ClubMember.filter({ user_email: user.email, status: "active" }),
      loadCurrentPlanNames(plansClient(base44)),
    ]);
    if ((club || []).some((c) => isLiveMembershipRow(c) && isCurrentPlan(c.plan, plans))) evidence.push("club");
  } catch {
    /* ignore — treat as no Club membership */
  }

  // (b) A book bought with its own Gumroad purchase key.
  try {
    const bookPurchases = await base44.entities.BookPurchase.filter({
      user_email: user.email,
      status: "active",
    });
    if (bookPurchases && bookPurchases.length > 0) evidence.push("book_purchase");
  } catch {
    /* ignore — treat as no book purchase */
  }

  // (c) A paid platform purchase — digital products and subscriptions.
  try {
    const purchases = await base44.entities.Base44Purchase.filter({ status: "paid" });
    const paid = (purchases || []).some(
      (p) =>
        p.appUserId === user.id ||
        (!!email && String(p.buyerEmail || "").toLowerCase() === email)
    );
    if (paid) evidence.push("purchase");
  } catch {
    /* ignore — treat as no purchase */
  }

  // (d) A completed read-along.
  try {
    const finished = await base44.entities.FinishedBook.filter({ created_by_id: user.id });
    if (finished && finished.length > 0) evidence.push("finished_read_along");
  } catch {
    /* ignore — treat as nothing finished */
  }

  return evidence;
}