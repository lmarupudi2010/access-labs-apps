import { createClientFromRequest } from 'npm:@base44/sdk';
import { internalError } from "../../shared/internalError.ts";
import { signPrivateFileRef } from '../../shared/r2Storage.ts';

// Mints the buyer's own link for a paid digital download.
//
// The entitlement is the PAID Base44Purchase row create-checkout wrote and payments-webhook
// flipped to "paid" — never anything the client claims. The stored file reference stays on the
// server; only a short-lived signed URL leaves here.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) {
      return Response.json({ error: 'Sign in to download your purchase' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const productId = String((body && body.productId) || '').trim();
    if (!productId) return Response.json({ error: 'productId required' }, { status: 400 });

    const product = await base44.asServiceRole.entities.DigitalProduct.get(productId).catch(() => null);
    if (!product || !product.isPublished || product.isFree) {
      return Response.json({ error: 'Download not found' }, { status: 404 });
    }

    const purchases = await base44.asServiceRole.entities.Base44Purchase.filter({
      productId,
      status: 'paid',
    });
    const email = String(user.email || '').toLowerCase();
    const owned = (purchases || []).some(
      (p) =>
        p.appUserId === user.id ||
        (!!email && String(p.buyerEmail || '').toLowerCase() === email)
    );
    if (!owned) {
      console.error('getDigitalDownloadUrl: no paid purchase for this buyer', {
        productId,
        userId: user.id,
      });
      return Response.json({ error: 'No paid purchase found for this download' }, { status: 403 });
    }

    const publicUrl = String(product.downloadUrl || '').trim();
    if (publicUrl) return Response.json({ url: publicUrl, file_name: product.title });

    const fileUri = String(product.file_uri || '').trim();
    if (!fileUri) {
      return Response.json({ error: 'This download has no file attached yet' }, { status: 404 });
    }

    const signedUrl = await signPrivateFileRef(base44, fileUri, 900);
    if (!signedUrl) {
      console.error('getDigitalDownloadUrl: file could not be signed', { productId });
      return Response.json({ error: "This download isn't ready yet — please try again later" }, { status: 502 });
    }

    return Response.json({ url: signedUrl, file_name: product.title });
  } catch (error) {
    console.error('getDigitalDownloadUrl: unhandled error', error);
    return internalError(error, "getDigitalDownloadUrl");
  }
}