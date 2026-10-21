import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { checkBookAccess } from '../../shared/entitlements.ts';

// Writes a review for a signed-in reader. It runs here rather than in the browser so
// `user_id` and `is_verified` are trustworthy: eligibility is decided from the app's own
// access records, never from anything the client sends.
//
// Verification evidence:
//   Book           — the read-along was finished, or the reader holds a verified purchase
//                    (book purchase key, Club key, active entitlement or subscription).
//   DigitalProduct — a paid purchase of that product by this reader.
//   Anything else  — sign-in only, so the review is saved unverified.
const VERIFIED_BOOK_ACCESS = ['purchase', 'club', 'subscription', 'admin'];

async function finishedReadAlong(base44, userId, bookId) {
  const rows = await base44.asServiceRole.entities.FinishedBook.filter({
    bookId,
    created_by_id: userId,
  });
  return !!(rows && rows.length);
}

async function paidForProduct(base44, user, productId) {
  const purchases = await base44.asServiceRole.entities.Base44Purchase.filter({
    productId,
    status: 'paid',
  });
  const email = String(user.email || '').toLowerCase();
  return (purchases || []).some(
    (p) =>
      p.appUserId === user.id ||
      (!!email && String(p.buyerEmail || '').toLowerCase() === email)
  );
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) {
      return Response.json({ ok: false, message: 'Please sign in to write a review.' });
    }

    const payload = (await req.json().catch(() => ({}))) || {};
    const targetType = String(payload.targetType || '').trim();
    const targetId = String(payload.targetId || '').trim();
    const rating = Number(payload.rating);
    if (!targetType || !targetId || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return Response.json(
        { ok: false, message: 'Please choose a rating from 1 to 5 stars.' },
        { status: 400 }
      );
    }

    let verified = false;

    if (targetType === 'Book') {
      const finished = await finishedReadAlong(base44, user.id, targetId);
      const access = finished ? null : await checkBookAccess(base44, user, targetId);
      verified = finished || VERIFIED_BOOK_ACCESS.includes(access && access.accessType);
      if (!verified) {
        return Response.json({
          ok: false,
          message:
            'Reviews come from readers who have finished this read-along or verified a purchase. Finish the read-along, or add your purchase or Club key, and you can review it.',
        });
      }
    } else if (targetType === 'DigitalProduct') {
      verified = await paidForProduct(base44, user, targetId);
      if (!verified) {
        return Response.json({
          ok: false,
          message:
            'Reviews come from families who own this product. Your review opens as soon as your payment is confirmed.',
        });
      }
    }

    const review = await base44.asServiceRole.entities.Review.create({
      targetType,
      targetId,
      rating: Math.round(rating),
      reviewerName: String(user.full_name || user.email || 'A reader'),
      title: String(payload.title || '').trim(),
      body: String(payload.body || '').trim(),
      readingTip: String(payload.readingTip || '').trim(),
      user_id: user.id,
      is_verified: verified,
      isApproved: false,
    });

    return Response.json({ ok: true, review });
  } catch (error) {
    console.error('submitReview: failed', error);
    return Response.json(
      { ok: false, message: 'Could not save your review. Please try again.' },
      { status: 500 }
    );
  }
}