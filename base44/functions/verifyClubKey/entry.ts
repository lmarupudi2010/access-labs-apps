import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// Verifies a Read-Along Club member key.
//
// Since the store moved to Base44 Payments, a paid subscription writes the member's
// ClubMember row itself, so the membership works with no key at all and this function is the
// way back in for anyone who does hold a key: a Base44-issued key (issued by the payments
// webhook when a subscription is paid) activates the signed-in member's own row.
//
// Gumroad keys from members who joined earlier keep verifying, when the club's Gumroad product
// ids are still configured; nothing requires them any more.
const GUMROAD_VERIFY_URL = "https://api.gumroad.com/v2/licenses/verify";

function purchaseIsInactive(purchase) {
  if (!purchase) return true;
  return (
    !!purchase.refunded ||
    !!purchase.chargebacked ||
    !!purchase.subscription_cancelled_at ||
    !!purchase.subscription_ended_at ||
    !!purchase.subscription_failed_at
  );
}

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

    // (2) A legacy Gumroad key: verify it against the club products the site still lists, and
    // record the result for the signed-in family.
    const settings = await base44.entities.SiteSetting.list();
    const setting = (settings && settings[0]) || {};
    const productIds = String(setting.clubGumroadProductId || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    let purchase = null;
    for (const productId of productIds) {
      const response = await fetch(GUMROAD_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          product_id: productId,
          license_key: licenseKey,
          increment_uses_count: 'false',
        }),
        signal: AbortSignal.timeout(10000),
      });
      const data = await response.json().catch(() => null);
      if (data && data.success && data.purchase) {
        purchase = data.purchase;
        break;
      }
    }

    const active = !!purchase && !purchaseIsInactive(purchase);
    const status = active ? 'active' : 'inactive';
    const plan = purchase ? (purchase.variants || purchase.product_name || '') : '';

    if (purchase) {
      const existing = await base44.asServiceRole.entities.ClubMember.filter({ user_email: user.email });
      const payload = {
        user_email: user.email,
        license_key: licenseKey,
        plan,
        status,
        last_checked: lastChecked,
      };
      if (existing && existing.length > 0) {
        await base44.asServiceRole.entities.ClubMember.update(existing[0].id, payload);
      } else {
        await base44.asServiceRole.entities.ClubMember.create(payload);
      }
    }

    console.log('verifyClubKey: user=' + user.email + ' status=' + status + ' plan=' + plan);
    return Response.json({
      active,
      status,
      plan,
      lastChecked,
      reason: active ? 'active' : purchase ? 'inactive_purchase' : 'key_not_found',
    });
  } catch (error) {
    console.log('verifyClubKey error: ' + (error && error.message));
    return internalError(error, "verifyClubKey");
  }
}