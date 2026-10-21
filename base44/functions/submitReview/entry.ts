import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { reviewerEvidence } from '../../shared/entitlements.ts';

// Writes a review for a signed-in reader. It runs here rather than in the browser so
// `user_id` and `is_verified` are trustworthy.
//
// ONLY VERIFIED READERS MAY POST. A reader counts as verified when they hold one of the
// app's own access records: an active Read-Along Club membership (a Gumroad licence
// verified by verifyClubKey), a verified book purchase, a paid digital purchase or
// subscription, or a finished read-along. Every accepted review is therefore saved with
// is_verified true; the flag is decided here and can never come from the client.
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
          'Reviews come from verified readers. Join the Read-Along Club, or add the purchase key from your receipt, and you can review right away.',
      });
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

    const review = await base44.asServiceRole.entities.Review.create({
      targetType,
      targetId,
      rating: Math.round(rating),
      reviewerName: String(user.full_name || user.email || 'A reader'),
      title: String(payload.title || '').trim(),
      body: String(payload.body || '').trim(),
      readingTip: String(payload.readingTip || '').trim(),
      user_id: user.id,
      is_verified: true,
      isApproved: false,
    });

    console.log(
      'submitReview: saved review=' + review.id + ' user=' + user.id + ' evidence=' + evidence.join(',')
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