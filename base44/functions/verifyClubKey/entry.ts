import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from "../../shared/callerRateLimit.ts";
import { isLiveMembershipRow } from "../../shared/membershipLifecycle.js";

// Verifies a membership member key.
//
// Since the store moved to Base44 Payments, a paid subscription writes the member's
// ClubMember row itself, so the membership works with no key at all and this function is the
// way back in for anyone who does hold a key: a Base44-issued key (issued by the payments
// webhook when a subscription is paid) activates the signed-in member's own row.
//
// Keys this app issued are the only keys it verifies: the Club sells through Base44 Payments,
// so there is no provider licence left to check a key against.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'auth_required' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const licenseKey = String(body.licenseKey || '').trim();
    if (!licenseKey || licenseKey.length > 200) {
      return Response.json({ error: 'license_key_required' }, { status: 400 });
    }
    const lastChecked = new Date().toISOString();

    // A key is a credential: a caller may only try a handful in a short window, so a
    // script cannot guess the key space from one account.
    const allowed = await checkCallerRateLimit(base44, user.id, {
      prefix: 'verify_club_key',
      windowMs: 10 * 60 * 1000,
      max: 12,
    });
    if (!allowed) {
      return Response.json({ error: 'too_many_requests', reason: 'too_many_requests' }, { status: 429 });
    }

    // (1) A key this app issued when the subscription was paid. The key belongs to the
    // account it was issued to: presenting it proves nothing on its own, so it is never
    // re-bound to another account. A key someone else holds is answered exactly like an
    // unknown key, which gives a guesser no way to tell a real key from a made-up one.
    const issued = await base44.asServiceRole.entities.ClubMember.filter({ license_key: licenseKey });
    const issuedRow = (issued || [])[0];
    const ownerEmail = String(issuedRow?.user_email || '').trim().toLowerCase();
    if (issuedRow && ownerEmail && ownerEmail === String(user.email || '').trim().toLowerCase()) {
      const active = isLiveMembershipRow(issuedRow);
      await base44.asServiceRole.entities.ClubMember
        .update(issuedRow.id, { last_checked: lastChecked })
        .catch(() => null);
      console.log('verifyClubKey: issued key user=' + user.email + ' status=' + (active ? 'active' : 'inactive'));
      return Response.json({
        active,
        status: active ? 'active' : 'inactive',
        plan: issuedRow.plan || '',
        lastChecked,
        reason: active ? 'active' : 'inactive_purchase',
      });
    }

    // (2) Any other key is not one of ours: the Club sells through Base44 Payments, so a key
    // this app did not issue cannot unlock anything.
    console.log('verifyClubKey: unknown key user=' + user.email);
    return Response.json({
      active: false,
      status: 'inactive',
      plan: '',
      lastChecked,
      reason: 'key_not_found',
    });
  } catch (error) {
    console.log('verifyClubKey error: ' + (error && error.message));
    return internalError(error, "verifyClubKey");
  }
}