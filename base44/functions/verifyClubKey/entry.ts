import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// Verifies a Read-Along Club licence key against Gumroad and records the result for
// the signed-in family. A key counts as active only when Gumroad says success and the
// purchase is not refunded, charged back, cancelled, ended or failed.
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

    const settings = await base44.entities.SiteSetting.list();
    const setting = (settings && settings[0]) || {};
    const productIds = String(setting.clubGumroadProductId || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    if (productIds.length === 0) {
      console.log('verifyClubKey: clubGumroadProductId is not set on SiteSetting');
      return Response.json({ active: false, status: 'inactive', reason: 'not_configured' });
    }

    // The monthly, semi-annual and yearly memberships are separate Gumroad products, so
    // try each configured product id and stop at the first key that verifies.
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
    const lastChecked = new Date().toISOString();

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