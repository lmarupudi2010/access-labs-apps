import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// Verifies a book purchase key against the book's own Gumroad product and records
// the unlock for the signed-in family. A key counts as active only when Gumroad says
// success and the purchase is not refunded, charged back, cancelled, ended or failed.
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
    const bookId = String(body.bookId || '').trim();
    const licenseKey = String(body.licenseKey || '').trim();
    if (!bookId) return Response.json({ error: 'book_id_required' }, { status: 400 });
    if (!licenseKey || licenseKey.length > 200) {
      return Response.json({ error: 'license_key_required' }, { status: 400 });
    }

    let book = null;
    try {
      book = await base44.entities.Book.get(bookId);
    } catch {
      book = null;
    }
    if (!book) return Response.json({ error: 'book_not_found' }, { status: 404 });

    const productId = String(book.gumroad_product_id || '').trim();
    if (!productId) {
      console.log('verifyBookPurchaseKey: gumroad_product_id is not set on book ' + bookId);
      return Response.json({ active: false, status: 'inactive', reason: 'not_configured' });
    }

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
    const purchase = data && data.success ? data.purchase : null;

    const active = !!purchase && !purchaseIsInactive(purchase);
    const status = active ? 'active' : 'inactive';
    const lastChecked = new Date().toISOString();

    const existing = await base44.asServiceRole.entities.BookPurchase.filter({
      user_email: user.email,
      book_id: bookId,
    });
    const payload = {
      user_email: user.email,
      book_id: bookId,
      license_key: licenseKey,
      status,
      last_checked: lastChecked,
    };
    if (existing && existing.length > 0) {
      await base44.asServiceRole.entities.BookPurchase.update(existing[0].id, payload);
    } else {
      await base44.asServiceRole.entities.BookPurchase.create(payload);
    }

    console.log('verifyBookPurchaseKey: user=' + user.email + ' book=' + bookId + ' status=' + status);
    return Response.json({
      active,
      status,
      lastChecked,
      reason: active ? 'active' : purchase ? 'inactive_purchase' : 'key_not_found',
    });
  } catch (error) {
    console.log('verifyBookPurchaseKey error: ' + (error && error.message));
    return internalError(error, "verifyBookPurchaseKey");
  }
}