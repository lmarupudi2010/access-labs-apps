import { createClientFromRequest } from 'npm:@base44/sdk';
import { internalError } from "../../shared/internalError.ts";
import { resolveDownload } from "../../shared/protectedDownload.ts";

// Mints the link for a digital download, through the shared download rule
// (base44/shared/downloadAccess.js). The entitlement is the PAID Base44Purchase
// row create-checkout wrote and payments-webhook flipped to "paid", or a plan
// that includes the product, never anything the client claims. A private file
// leaves only as a short-lived signed URL; a stored public address is handed
// over only after the same check.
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

    const result = await resolveDownload(base44, user, 'digital', productId);
    if (result.status === 404) {
      const message = result.body.reason === 'no_file' ? 'This download has no file attached yet' : 'Download not found';
      return Response.json({ error: message }, { status: 404 });
    }
    if (!result.body.allowed) {
      console.error('getDigitalDownloadUrl: not entitled', { productId, userId: user.id, reason: result.body.reason });
      return Response.json(
        { error: 'No paid purchase or plan includes this download', ...result.body },
        { status: 403 }
      );
    }
    return Response.json({ url: result.body.url, file_name: result.body.title });
  } catch (error) {
    console.error('getDigitalDownloadUrl: unhandled error', error);
    return internalError(error, "getDigitalDownloadUrl");
  }
}
