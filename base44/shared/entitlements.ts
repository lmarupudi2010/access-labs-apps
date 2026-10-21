// Shared entitlement check used by verifyBookAccess and getBookReaderContent.
// `base44` is a user-scoped client (createClientFromRequest). `user` may be null (guest).
// BookEntitlement / UserSubscription reads are RLS-scoped to the user, so a guest
// (no user.id) naturally gets no records.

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
  if (book.readAlongEnabled === false) {
    return { hasAccess: false, accessType: null, reason: "read_along_disabled", book };
  }
  // Free books are open to everyone, including guests.
  if (book.isFree) {
    return { hasAccess: true, accessType: "free", reason: "free_book", book };
  }
  // Non-free books require an authenticated user.
  if (!user) {
    return { hasAccess: false, accessType: null, reason: "auth_required", book };
  }
  // (a) Active Read-Along Club membership — a Gumroad licence verified by verifyClubKey.
  // Skipped while previewing as a visitor, so the Club lock stays visible.
  if (!previewVisitor) {
    try {
      const clubRows = await base44.entities.ClubMember.filter({
        user_email: user.email,
        status: "active",
      });
      if (clubRows && clubRows.length > 0) {
        return { hasAccess: true, accessType: "club", reason: "active_club", book };
      }
    } catch {
      /* ignore — treat as no Club membership */
    }
  }
  // (b) A direct book purchase, unlocked with the book's own Gumroad purchase key.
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
  // (c) Active purchase entitlement for this book.
  try {
    const entitlements = await base44.entities.BookEntitlement.filter({
      userId: user.id,
      bookId,
      status: "active",
    });
    if (entitlements && entitlements.length > 0) {
      return { hasAccess: true, accessType: "purchase", reason: "active_entitlement", book };
    }
  } catch {
    /* ignore — treat as no entitlement */
  }
  // (d) Active subscription, only if the book is subscription-eligible.
  if (book.subscriptionEligible !== false) {
    try {
      const subs = await base44.entities.UserSubscription.filter({
        userId: user.id,
        status: "active",
      });
      const now = new Date();
      const hasActive = (subs || []).some(
        (s) => !s.currentPeriodEnd || new Date(s.currentPeriodEnd) >= now
      );
      if (hasActive) {
        return { hasAccess: true, accessType: "subscription", reason: "active_subscription", book };
      }
    } catch {
      /* ignore */
    }
    // (e) Expired / cancelled subscription -> renewal prompt (progress preserved).
    try {
      const allSubs = await base44.entities.UserSubscription.filter({ userId: user.id });
      const now = new Date();
      const hasExpired = (allSubs || []).some(
        (s) =>
          s.status === "expired" ||
          s.status === "cancelled" ||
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

  // (a) Active Read-Along Club membership — a Gumroad licence verified by verifyClubKey.
  try {
    const club = await base44.entities.ClubMember.filter({
      user_email: user.email,
      status: "active",
    });
    if (club && club.length > 0) evidence.push("club");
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