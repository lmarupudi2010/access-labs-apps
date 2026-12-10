import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { reviewerEvidence } from '../../shared/entitlements.ts';
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// Writes a review for a signed-in reader. It runs here rather than in the browser so
// `user_id`, the display name, `is_verified` and `verified_purchase` are trustworthy.
//
// ONLY VERIFIED READERS MAY POST. A reader counts as verified when they hold one of the
// app's own access records: an active membership (a Gumroad licence
// verified by verifyClubKey), a verified book purchase, a paid digital purchase or
// subscription, or a finished read-along. Every accepted review is therefore saved with
// is_verified true; the flag is decided here and can never come from the client.
//
// The review text is never written or edited here: only what the reviewer typed is saved,
// and every review starts as `status: "pending"` until an admin approves it.
//
// `{ check: true }` asks only whether the caller may review, so the form can stay
// hidden from readers who are not eligible yet.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) {
      return Response.json({ ok: false, verified: false, message: 'Please sign in to write a review.' });
    }

    const payload = (await req.json().catch(() => ({}))) || {};

    // Service-role reads scoped to this reader; only labels leave this function.
    const evidence = await reviewerEvidence(base44.asServiceRole, user);
    const verified = evidence.length > 0;

    if (payload.check === true) {
      return Response.json({ ok: true, verified });
    }

    if (!verified) {
      console.log('submitReview: not a verified reader user=' + user.id);
      return Response.json({
        ok: false,
        verified: false,
        message:
          'Reviews come from verified readers. Join a membership plan, or add the purchase key from your receipt, and you can review right away.',
      });
    }

    // A verified reader may write a handful of reviews, not an unlimited stream
    // of them: the row is created with the service role, so the cap lives here.
    if (!(await checkCallerRateLimit(base44, user.id, { prefix: 'submit_review', windowMs: 60 * 60 * 1000, max: 10 }))) {
      return Response.json(
        { ok: false, verified, message: 'That is a few too many reviews just now. Please try again later.' },
        { status: 429 }
      );
    }

    const targetType = String(payload.targetType || '').trim();
    const targetId = String(payload.targetId || '').trim();
    const rating = Number(payload.rating);
    if (!targetType || !targetId || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return Response.json(
        { ok: false, verified, message: 'Please choose a rating from 1 to 5 stars.' },
        { status: 400 }
      );
    }

    const verifiedPurchase = await hasPaidPurchase(base44, user, targetType, targetId);

    const review = await base44.asServiceRole.entities.Review.create({
      targetType,
      targetId,
      rating: Math.round(rating),
      reviewerName: displayName(user),
      title: String(payload.title || '').trim(),
      body: String(payload.body || '').trim(),
      readingTip: String(payload.readingTip || '').trim(),
      user_id: user.id,
      is_verified: true,
      verified_purchase: verifiedPurchase,
      status: 'pending',
      isApproved: false,
    });

    console.log(
      'submitReview: saved review=' +
        review.id +
        ' user=' +
        user.id +
        ' verified_purchase=' +
        verifiedPurchase +
        ' evidence=' +
        evidence.join(',')
    );
    return Response.json({ ok: true, verified: true, review });
  } catch (error) {
    console.log('submitReview: failed ' + (error && error.message));
    return Response.json(
      { ok: false, message: 'Could not save your review. Please try again.' },
      { status: 500 }
    );
  }
}

// The public display name: first name plus last initial, e.g. "Priya K.".
// Falls back to the start of the email address when no name is stored.
function displayName(user) {
  const full = String(user.full_name || '').trim();
  if (full) {
    const parts = full.split(/\s+/);
    const first = parts[0];
    const lastInitial = parts.length > 1 ? parts[parts.length - 1].charAt(0).toUpperCase() : '';
    return lastInitial ? `${first} ${lastInitial}.` : first;
  }
  const local = String(user.email || '').split('@')[0].replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  if (!local) return 'A reader';
  const bits = local.split(/\s+/);
  const first = bits[0].charAt(0).toUpperCase() + bits[0].slice(1);
  const lastInitial = bits.length > 1 ? bits[bits.length - 1].charAt(0).toUpperCase() : '';
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

// True only when this account actually paid for this exact item. A membership, an
// access code or a finished read-along does not count as a purchase of the item.
async function hasPaidPurchase(base44, user, targetType, targetId) {
  const db = base44.asServiceRole || base44;
  const email = String(user.email || '').toLowerCase();
  const isMine = (p) =>
    !!p && (p.appUserId === user.id || (!!email && String(p.buyerEmail || '').toLowerCase() === email));

  try {
    if (targetType === 'Book') {
      const keyed = await db.entities.Base44Purchase.filter({
        productId: `book:${targetId}`,
        status: 'paid',
      });
      if ((keyed || []).some(isMine)) return true;
      const gumroad = await db.entities.BookPurchase.filter({
        user_email: user.email,
        book_id: targetId,
        status: 'active',
      });
      return (gumroad || []).length > 0;
    }
    if (targetType === 'DigitalProduct') {
      const rows = await db.entities.Base44Purchase.filter({ productId: targetId, status: 'paid' });
      return (rows || []).some(isMine);
    }
  } catch (error) {
    console.log('submitReview: purchase check failed ' + (error && error.message));
  }
  return false;
}