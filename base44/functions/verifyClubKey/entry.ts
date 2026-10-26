import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// Verifies a Read-Along Club member key.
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

    // (1) A key this app issued when the subscription was paid. Binding it to the signed-in
    // member's email is what makes the key theirs.
    const issued = await base44.asServiceRole.entities.ClubMember.filter({ license_key: licenseKey });
    const issuedRow = (issued || [])[0];
    if (issuedRow) {
      const active = issuedRow.status === 'active';
      if (active && issuedRow.user_email !== user.email) {
        await base44.asServiceRole.entities.ClubMember.update(issuedRow.id, {
          user_email: user.email,
          last_checked: lastChecked,
        });
      }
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